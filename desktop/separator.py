"""
Remuz - the engine.

Removes background music from a video or audio file and keeps the voice,
using the open-source Demucs AI model (MIT licence, Meta AI Research).

Pipeline:
  1. FFmpeg decodes the input's audio to a temporary 44.1 kHz stereo WAV.
  2. One quick pass measures the loudness of the whole file (global normalisation,
     so every part of the file is treated the same).
  3. Demucs separates the audio chunk by chunk (30 s at a time, 1 s crossfades)
     and the voice is written to disk as it goes. Memory use stays flat whether
     the file is 3 minutes or 3 hours long.
  4. FFmpeg puts the voice back on the original video (picture copied untouched)
     or encodes it as MP3 / M4A / WAV.
"""
import os

# Lets Apple Silicon Macs fall back to CPU for the few operations their GPU lacks.
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

import re
import shutil
import subprocess
import tempfile
import time

import numpy as np
import soundfile as sf
import torch

SAMPLE_RATE = 44100
CHUNK_SECONDS = 30
CROSSFADE_SECONDS = 1

# "fast": the standard htdemucs model.
# "best": the fine-tuned htdemucs_ft bag. That bag holds one specialist model per
#         instrument; only its vocals specialist is run, and it is run twice on
#         slightly shifted audio and averaged (cleaner, about 2x the time of "fast").
QUALITY = {
    "fast": {"model": "htdemucs", "shifts": 0},
    "best": {"model": "htdemucs_ft", "shifts": 2},
}


class Cancelled(Exception):
    pass


class UserError(Exception):
    """An error with a short code the interface can translate."""
    def __init__(self, code, detail=""):
        super().__init__(detail or code)
        self.code = code
        self.detail = detail


# ---------------------------------------------------------------- FFmpeg

def ffmpeg_exe():
    """System FFmpeg if installed, else the copy bundled by imageio-ffmpeg."""
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        raise UserError("no_ffmpeg", "FFmpeg was not found.")


def run_ffmpeg(args):
    cmd = [ffmpeg_exe(), "-hide_banner", "-nostdin", "-loglevel", "error", "-y"] + args
    kw = {}
    if os.name == "nt":
        kw["creationflags"] = 0x08000000  # CREATE_NO_WINDOW
    result = subprocess.run(cmd, capture_output=True, text=True,
                            encoding="utf-8", errors="replace", **kw)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip()[-600:] or "FFmpeg failed")


def probe(path):
    """Returns (has_audio, video_codec or None) by reading FFmpeg's stream list."""
    kw = {"creationflags": 0x08000000} if os.name == "nt" else {}
    out = subprocess.run([ffmpeg_exe(), "-hide_banner", "-nostdin", "-i", path],
                         capture_output=True, text=True, encoding="utf-8",
                         errors="replace", **kw).stderr
    streams = [l for l in out.splitlines() if re.search(r"Stream #\d+:\d+", l)]
    has_audio = any("Audio:" in l for l in streams)
    # Cover art inside MP3/M4A shows up as an "attached pic" video stream: ignore it.
    video = [l for l in streams if "Video:" in l and "attached pic" not in l]
    if not streams:
        raise UserError("unreadable", out.strip().splitlines()[-1] if out.strip() else "")
    codec = None
    if video:
        m = re.search(r"Video:\s*([A-Za-z0-9_]+)", video[0])
        codec = m.group(1).lower() if m else "unknown"
    return has_audio, codec


# ---------------------------------------------------------------- Model

_model_cache = {}


def device():
    if torch.cuda.is_available():
        return "cuda"
    mps = getattr(torch.backends, "mps", None)
    if mps is not None and mps.is_available():
        return "mps"
    return "cpu"


def device_label():
    d = device()
    if d == "cuda":
        return "GPU · " + torch.cuda.get_device_name(0)
    if d == "mps":
        return "Apple GPU"
    return "CPU"


def load_model(quality):
    cfg = QUALITY.get(quality, QUALITY["fast"])
    name = cfg["model"]
    if name in _model_cache:
        return _model_cache[name]

    if os.environ.get("REMUZ_TEST_MODEL") == "1":
        # Untrained model with the same architecture - only for testing the
        # pipeline where the real weights can't be downloaded.
        from demucs.htdemucs import HTDemucs
        model = HTDemucs(sources=["drums", "bass", "other", "vocals"], channels=16)
        model.samplerate = SAMPLE_RATE
    else:
        from demucs.pretrained import get_model
        from demucs.apply import BagOfModels
        model = get_model(name)  # downloads once: ~80 MB (fast) / ~320 MB (best)
        if isinstance(model, BagOfModels):
            v = model.sources.index("vocals")
            w = [ws[v] for ws in model.weights]
            nonzero = [i for i, x in enumerate(w) if x]
            if len(model.models) == 1 or len(nonzero) == 1:
                # Run only the model that produces the vocals
                model = model.models[nonzero[0] if nonzero else 0]
    model.eval()
    _model_cache[name] = model
    return model


# ---------------------------------------------------------------- Separation

def _global_stats(wav_path):
    """Mean and standard deviation of the mono mix, computed in blocks."""
    n, s, s2 = 0, 0.0, 0.0
    with sf.SoundFile(wav_path) as f:
        for block in f.blocks(blocksize=SAMPLE_RATE * 30, dtype="float32", always_2d=True):
            mono = block.mean(axis=1).astype(np.float64)
            n += mono.size
            s += mono.sum()
            s2 += (mono ** 2).sum()
    if n == 0:
        raise UserError("no_audio")
    mean = s / n
    std = max(np.sqrt(max(s2 / n - mean ** 2, 0.0)), 1e-8)
    return float(mean), float(std), n


def separate_to_file(mix_path, voice_path, quality, progress, cancelled):
    from demucs.apply import apply_model

    cfg = QUALITY.get(quality, QUALITY["fast"])
    model = load_model(quality)
    dev = device()
    model.to(dev)
    vocals_idx = model.sources.index("vocals")

    mean, std, total = _global_stats(mix_path)
    chunk = CHUNK_SECONDS * SAMPLE_RATE
    fade = CROSSFADE_SECONDS * SAMPLE_RATE
    started = time.time()

    with sf.SoundFile(mix_path) as src, \
         sf.SoundFile(voice_path, "w", SAMPLE_RATE, 2, subtype="PCM_16") as dst:
        prev_tail = None
        start = 0
        while start < total:
            if cancelled():
                raise Cancelled()
            end = min(start + chunk + fade, total)
            src.seek(start)
            piece = src.read(end - start, dtype="float32", always_2d=True)
            x = torch.from_numpy(((piece.T - mean) / std).copy())[None]
            with torch.no_grad():
                out = apply_model(model, x, shifts=cfg["shifts"], split=True,
                                  overlap=0.25, device=dev, progress=False)
            voice = (out[0, vocals_idx].cpu().numpy().T * std + mean)

            # Crossfade with the overlapping tail of the previous chunk
            if prev_tail is not None:
                f = min(len(prev_tail), len(voice))
                ramp = np.linspace(0.0, 1.0, f, dtype=np.float32)[:, None]
                voice[:f] = prev_tail[:f] * (1 - ramp) + voice[:f] * ramp

            if end < total:
                dst.write(np.clip(voice[:chunk], -1, 1))
                prev_tail = voice[chunk:]
            else:
                dst.write(np.clip(voice, -1, 1))

            done = min(end, total) / total
            elapsed = time.time() - started
            eta = elapsed / done * (1 - done) if done > 0 else None
            progress("removing", done, eta)
            if end >= total:
                break
            start += chunk


# ---------------------------------------------------------------- Public API

def clean_name(name):
    """Keeps any language (Malayalam, Arabic...) and removes only characters
    that are not allowed in file names."""
    stem = os.path.splitext(os.path.basename(name))[0]
    stem = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "", stem).strip(" .")
    return stem[:120] or "file"


def unique_path(folder, filename):
    base, ext = os.path.splitext(filename)
    path, i = os.path.join(folder, filename), 2
    while os.path.exists(path):
        path = os.path.join(folder, f"{base} ({i}){ext}")
        i += 1
    return path


def process_file(input_path, output_dir, preview_dir, original_name=None,
                 quality="fast", audio_format="mp3",
                 progress=lambda stage, frac, eta=None: None,
                 cancelled=lambda: False):
    """Cleans one file. Returns a dict with the output and preview paths."""
    base = clean_name(original_name or input_path)
    progress("reading", 0.0)
    has_audio, video_codec = probe(input_path)
    is_video = video_codec is not None
    if not has_audio:
        raise UserError("no_audio")

    work = tempfile.mkdtemp(prefix="remuz_")
    try:
        mix_wav = os.path.join(work, "mix.wav")
        voice_wav = os.path.join(work, "voice.wav")
        run_ffmpeg(["-i", input_path, "-map", "0:a:0", "-vn", "-sn", "-dn",
                    "-ac", "2", "-ar", str(SAMPLE_RATE), "-c:a", "pcm_s16le", mix_wav])
        duration = sf.info(mix_wav).frames / SAMPLE_RATE
        if duration < 0.1:
            raise UserError("no_audio")

        progress("model", 0.0)
        load_model(quality)
        separate_to_file(mix_wav, voice_wav, quality, progress, cancelled)

        progress("saving", 1.0)
        os.makedirs(output_dir, exist_ok=True)
        if is_video:
            out_path = unique_path(output_dir, f"{base} - voice only.mp4")
            common = ["-i", input_path, "-i", voice_wav, "-map", "0:v:0", "-map", "1:a:0",
                      "-map_metadata", "0", "-c:a", "aac", "-b:a", "192k",
                      "-shortest", "-movflags", "+faststart"]
            reencode = common + ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                                 "-pix_fmt", "yuv420p", out_path]
            if video_codec in ("h264", "hevc"):
                # Picture copied untouched: fast, no quality loss
                try:
                    run_ffmpeg(common + ["-c:v", "copy", out_path])
                except RuntimeError:
                    run_ffmpeg(reencode)
            else:
                # VP9/AV1/old formats: convert to H.264 so it plays on every
                # phone and can be sent on WhatsApp
                run_ffmpeg(reencode)
        else:
            ext = audio_format if audio_format in ("mp3", "wav", "m4a") else "mp3"
            out_path = unique_path(output_dir, f"{base} - voice only.{ext}")
            codec = {"mp3": ["-c:a", "libmp3lame", "-b:a", "192k"],
                     "wav": ["-c:a", "pcm_s16le"],
                     "m4a": ["-c:a", "aac", "-b:a", "192k"]}[ext]
            run_ffmpeg(["-i", voice_wav, "-i", input_path, "-map", "0:a",
                        "-map_metadata", "1"] + codec + [out_path])

        # Small previews for side-by-side listening in the app
        os.makedirs(preview_dir, exist_ok=True)
        prev_orig = os.path.join(preview_dir, "original.mp3")
        prev_voice = os.path.join(preview_dir, "voice.mp3")
        run_ffmpeg(["-i", mix_wav, "-c:a", "libmp3lame", "-b:a", "96k", prev_orig])
        run_ffmpeg(["-i", voice_wav, "-c:a", "libmp3lame", "-b:a", "96k", prev_voice])

        return {"output": out_path, "preview_original": prev_orig,
                "preview_voice": prev_voice, "is_video": is_video, "duration": duration}
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    # Command line:  python separator.py <file or folder> [fast|best]
    import sys
    if len(sys.argv) < 2:
        print("Usage: python separator.py <file or folder> [fast|best]")
        sys.exit(1)
    target = sys.argv[1]
    q = sys.argv[2] if len(sys.argv) > 2 else "fast"
    files = ([os.path.join(target, f) for f in sorted(os.listdir(target))]
             if os.path.isdir(target) else [target])
    for path in files:
        if not os.path.isfile(path):
            continue
        print(path)
        try:
            res = process_file(path, "output", tempfile.mkdtemp(), quality=q,
                               progress=lambda s, f, eta=None:
                               print(f"\r  {s}: {int(f * 100)}%   ", end="", flush=True))
            print("\n  Saved:", res["output"])
        except Exception as e:
            print("\n  Skipped:", e)
