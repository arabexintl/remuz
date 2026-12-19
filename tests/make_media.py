"""Creates the test files for tests/e2e.cjs in tests/.out/media.

Speech is synthesised with Piper (voice downloaded from Hugging Face) and mixed
with generated music (drums, bass, chords, melody) at equal loudness, so the
clean speech is known exactly and voice quality can be measured.
"""
import os, subprocess, sys, urllib.request, wave
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, ".out", "media"); os.makedirs(OUT, exist_ok=True)
SR, DUR = 44100, 20
VOICE = "ml/ml_IN/arjun/medium/ml_IN-arjun-medium"
TEXT = ("ഇന്നത്തെ ക്ലാസിലേക്ക് സ്വാഗതം. നമുക്ക് ചുറ്റുമുള്ള സൃഷ്ടിയുടെ അടയാളങ്ങളെക്കുറിച്ചാണ് ഇന്ന് നാം പഠിക്കുന്നത്. "
        "ആകാശവും സമുദ്രങ്ങളും ഭൂമിയിലെ ജീവജാലങ്ങളും എല്ലാം ഒരു വലിയ ജ്ഞാനത്തെ കാണിക്കുന്നു.")

def ff(*args): subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)

# ---- speech
name = os.path.basename(VOICE); model = os.path.join(OUT, name + ".onnx")
for ext in (".onnx", ".onnx.json"):
    if not os.path.exists(os.path.join(OUT, name + ext)):
        urllib.request.urlretrieve(f"https://huggingface.co/rhasspy/piper-voices/resolve/main/{VOICE}{ext}", os.path.join(OUT, name + ext))
from piper import PiperVoice
with wave.open(os.path.join(OUT, "speech22k.wav"), "wb") as w:
    PiperVoice.load(model).synthesize_wav(TEXT, w)
ff("-i", os.path.join(OUT, "speech22k.wav"), "-ar", str(SR), "-ac", "2", os.path.join(OUT, "speech44k.wav"))

# ---- music
rng = np.random.default_rng(7); n_total = SR * DUR
music = np.zeros((n_total, 2))
def env(n, a, d): x = np.arange(n) / SR; return np.minimum(x / a, 1) * np.exp(-x / d)
def add(sig, start, pan=0.5):
    i = int(start * SR); n = min(len(sig), n_total - i)
    if n > 0: music[i:i + n, 0] += sig[:n] * (1 - pan); music[i:i + n, 1] += sig[:n] * pan
beat = 0.6; chords = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 293.7]]
for b in range(int(DUR / beat)):
    st = b * beat; n = int(SR * 0.4); x = np.arange(n) / SR
    if b % 2 == 0: add(np.sin(2 * np.pi * (50 + 80 * np.exp(-x * 30)) * x) * env(n, .002, .15) * .9, st)
    else: add(rng.standard_normal(n) * env(n, .001, .08) * .35, st, .45)
    if b % 4 == 0:
        ch = chords[(b // 4) % 4]; cn = int(SR * beat * 4); cx = np.arange(cn) / SR
        add(sum(np.sin(2 * np.pi * f * cx) + .4 * np.sin(4 * np.pi * f * cx) for f in ch) * env(cn, .05, 2.5) * .12, st, .4)
        add((np.sign(np.sin(2 * np.pi * ch[0] / 4 * cx)) * .5 + np.sin(2 * np.pi * ch[0] / 4 * cx)) * env(cn, .01, 1.2) * .2, st)
mel = [440, 494, 523, 587, 659, 587, 523, 494]
for k in range(int(DUR / (beat * 2))):
    f = mel[k % 8]; n = int(SR * beat * 1.8); x = np.arange(n) / SR
    add((np.sin(2 * np.pi * f * x + .6 * np.sin(2 * np.pi * 5 * x)) + .3 * np.sin(4 * np.pi * f * x)) * env(n, .04, .9) * .18, k * beat * 2, .55)
music /= np.abs(music).max() * 1.25

sp, _ = sf.read(os.path.join(OUT, "speech44k.wav")); speech = np.zeros_like(music)
n = min(len(sp), n_total - 2 * SR); speech[2 * SR:2 * SR + n] = sp[:n]
music *= np.sqrt((speech[2 * SR:2 * SR + n] ** 2).mean()) / np.sqrt((music ** 2).mean())
mix = speech + music; k = min(1, .95 / np.abs(mix).max())
sf.write(os.path.join(OUT, "clean.wav"), speech * k, SR); sf.write(os.path.join(OUT, "mix.wav"), mix * k, SR)

# ---- the test files
mixw = os.path.join(OUT, "mix.wav")
ff("-f", "lavfi", "-i", f"testsrc=size=640x360:rate=25:duration={DUR}", "-i", mixw, "-c:v", "libx264", "-preset", "veryfast",
   "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", os.path.join(OUT, "lecture.mp4"))
ff("-f", "lavfi", "-i", "testsrc=size=320x240:rate=25:duration=8", "-f", "lavfi", "-i", "sine=f=330:d=8:sample_rate=48000",
   "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "200k", "-c:a", "libopus", "-shortest", os.path.join(OUT, "clip.webm"))
ff("-i", mixw, "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(OUT, "ക്ലാസ്.mp3"))
ff("-f", "lavfi", "-i", "sine=f=500:d=6:sample_rate=22050", "-ac", "1", os.path.join(OUT, "mono22k.wav"))
ff("-f", "lavfi", "-i", "testsrc=d=3", "-c:v", "libx264", os.path.join(OUT, "silent.mp4"))
print("test media ready in", OUT)
