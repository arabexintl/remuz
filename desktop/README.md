# Remuz: Remove the Music

**Remove background music from your own videos and audio, and keep the voice clear.**
Free and open-source. Runs completely on your own computer, so your files never leave it.

Made for lectures, classes, talks, khutbahs, news clips, recipes, vlogs and your own recordings.

Interface in **English · മലയാളം · العربية**

---

## Features

- **Video and audio:** MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, OGG, FLAC and more.
- **Many files at once:** drop a whole batch in. They're cleaned one after another, each with a progress bar and time remaining.
- **Compare before you download:** play the original and the voice-only version side by side.
- **Ready to share:** videos come back as MP4 that plays on any phone and can be sent on WhatsApp. Audio comes back as MP3, M4A or WAV.
- **Two quality levels:** *Fast*, and *Best*, which gives a cleaner voice and takes about twice as long.
- **Private:** no account, no ads, no tracking, no uploads. It works offline after the first start.
- **Uses your graphics card** automatically if you have one: an NVIDIA card or an Apple Silicon Mac.

## Install and start

You don't need to install anything first. The launcher sets everything up the first time, which downloads about 1 GB and takes a few minutes. After that it starts in seconds.

**Windows**
1. Download and unzip Remuz.
2. Double-click **`Start Remuz - Windows.bat`**.
   If Windows shows "Windows protected your PC", click **More info → Run anyway**.

**Mac**
1. Download and unzip Remuz.
2. Right-click **`Start Remuz - Mac.command`** → **Open** → **Open**. You only need to do this the first time; after that, double-clicking works.

**Linux**
```
bash start-linux.sh
```

Your browser opens Remuz at `http://localhost:7860`. Keep the black window open while you use it, and close it to stop the app.

The first time you clean a file, the AI model downloads: about 80 MB for Fast, or about 320 MB for Best.

## Using it

1. Choose the quality, and the format for audio files.
2. Drop files into the box, or click it to choose files.
3. When a file is done, click **Download**, or click **Open folder**. Every cleaned file is also saved in the `output` folder.

## How long does it take?

On an ordinary laptop with no graphics card, *Fast* takes roughly 0.5–1 minute per minute of audio. A graphics card makes it 5–20 times faster.

## Good to know

- **Singing counts as voice.** In a song or a nasheed, the singing stays and only the instruments are removed.
- When speech sits under very loud music, the voice may sound a little thin in places. *Best* helps.
- Only use it on videos and audio you have the right to edit.

## Advanced

**Command line**, for one file or a whole folder:
```
uv run separator.py "my lecture.mp4" best
uv run separator.py "D:\Lectures" fast
```

**NVIDIA graphics card on Windows.** The standard install runs on the CPU. To use your card:
```
uv sync
uv pip install --reinstall torch --index-url https://download.pytorch.org/whl/cu128
uv run --no-sync app.py
```

**Where cleaned files go:** set the `REMUZ_OUTPUT` environment variable to any folder.

## How it works

1. **FFmpeg** decodes the audio.
2. **Demucs** (Meta AI Research, MIT licence) separates the voice from the music, 30 seconds at a time with smooth crossfades, so memory stays low even for 3-hour files.
3. FFmpeg puts the clean voice back onto the untouched video.

| File | What it is |
|---|---|
| `separator.py` | The engine (also usable on its own from the command line) |
| `app.py` | Local web server: job queue, progress, downloads |
| `templates/index.html` | The interface and its translations |
| `pyproject.toml`, `uv.lock` | Dependencies, pinned for reproducible installs |

## Contributing

Improvements and new translations are welcome. To add a language, copy the `en` block in `templates/index.html`, translate it, and add a button for it. Then open a pull request.

## Licence

Remuz is MIT-licensed. You're free to use, copy, change and share it. See `LICENSE`, and see `THIRD_PARTY_NOTICES.md` for the open-source components it relies on.
