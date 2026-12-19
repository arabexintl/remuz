# Changelog

## 2.0.0 (December 2026)

First public, open-source release.

**Easier to install**
- No prerequisites. The launcher installs everything (Python, FFmpeg and the AI libraries) by itself, using `uv`. Version 1 needed a manual Python install with "Add to PATH", plus FFmpeg.
- Double-click launchers for Windows and Mac. A script is included for Linux.
- Dependencies are pinned in `uv.lock`, so every user gets the same tested versions. Intel Macs get the last PyTorch that supports them.

**Better results**
- "Best" quality now runs only the vocals specialist from the fine-tuned `htdemucs_ft` model, averaged over two passes. Version 1 ran all four specialists, three of which produce instruments the app throws away. That cost four times the work.
- Loudness is measured over the whole file instead of per chunk, so the voice level is consistent throughout.
- Chunk joins are crossfaded and verified to reproduce the input exactly (within 1 bit) through a pass-through test.

**Handles long files**
- Audio is streamed from disk in 30-second chunks and written as it goes, so memory use no longer grows with file length. Version 1 loaded the whole file into RAM, and a 2-hour lecture needed about 4 GB.

**More useful**
- Add many files at once. They're processed one after another, each with its own progress bar and time remaining.
- Cancel button, "Open folder" button, and "Clear finished".
- Videos that aren't H.264/HEVC (such as VP9 WebM) are converted to H.264 MP4, so they play on every phone and can be sent on WhatsApp. H.264 videos are copied untouched.
- MP3/M4A cover art is no longer mistaken for a video.
- Interface in English, Malayalam (മലയാളം) and Arabic (العربية, right-to-left). The app remembers your language and settings.
- Dark mode follows the system.

**Fixes**
- File names in Malayalam, Arabic or any other script are kept. Version 1 renamed them to "file".
- Apple Silicon Macs no longer crash on GPU operations the AI needs (CPU fallback is enabled).
- If port 7860 is busy, the app picks the next free port instead of failing.
- Temporary uploads and previews are cleaned up automatically.
- Security: the local server refuses requests from other websites open in the same browser (cross-site requests and DNS rebinding).

## 1.0.0
- First working version: one file at a time, Windows batch launcher.
