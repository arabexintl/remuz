# Tests

`bash tests/run.sh` checks ReMuz Web end to end in a real browser (headless Chromium via Playwright):

- the page loads, every text is translated (English, Malayalam, Arabic), Arabic is right-to-left
- it asks before the one-time AI download, and the download is under 60 MB
- a batch of five files: MP4 video, WebM video, an MP3 with a Malayalam name, a mono 22 kHz WAV, and a video with no sound (which must fail with a clear message)
- outputs: H.264 picture kept, AAC voice, same length, file names kept
- voice quality: Malayalam speech over music at equal loudness must reach at least 14 dB SI-SDR (normally about 17 dB)
- a second file needs no question and no download; deleting the saved AI works
- on a phone-sized screen the upload box is visible without scrolling

Needs Python 3, ffmpeg, Node with Playwright, and internet access to huggingface.co (speech voice for the test). Results go to `tests/.out/report.json`, with screenshots.
