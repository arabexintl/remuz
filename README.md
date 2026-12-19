# Remuz: Remove the Music

**Remove background music from videos and audio, and keep the voice.**

### ▶ Use it now: **https://arabexintl.github.io/remuz/**

Remuz comes in two editions, both free and open source:

| | **Remuz Web** (this folder) | **Remuz Desktop** ([`desktop/`](desktop/)) |
|---|---|---|
| Install | Nothing: open the link | Double-click a launcher (Windows, Mac, Linux) |
| Best for | Quick clips, any device | Long lectures, large batches |
| Privacy | Runs in your browser; nothing is uploaded | Runs on your computer; nothing is uploaded |

---

## Remuz Web

**Remove background music from videos and audio, right in your browser.**
Free, open source, and private: the AI runs on the visitor's own device. No file is ever uploaded, and there is no server, database or account.

English · മലയാളം · العربية

## What it does

- Takes video (MP4, MOV, WebM, MKV) or audio (MP3, M4A, WAV, OGG, FLAC).
- Gives back the same video with only the voice, with the picture copied untouched and perfectly in sync. Audio comes back as MP3, M4A or WAV.
- Handles several files at once, lets you compare the original and the voice-only version before downloading, and has a cancel button.
- Can be installed like an app, and works offline after the first visit.

## How private is it?

- The site is only static files. Processing happens in the visitor's browser, using WebGPU on the graphics card or WebAssembly on the processor.
- The AI model (about 170 MB) downloads once from Hugging Face. Before it's used, its SHA-256 checksum is verified, and then it's kept in the browser's cache.
- There's no analytics or tracking code. Like every website, your host keeps standard access logs (IP addresses, pages requested). They never contain anyone's files.

## Publish your own copy for free (pick one)

The site needs no build step: upload the folder as it is.

**GitHub Pages**
1. Create a public repository and upload everything in this folder.
2. Go to **Settings → Pages → Deploy from a branch → main / root**.
3. The site appears at `https://<your-name>.github.io/<repository>/`.

**Cloudflare Pages / Netlify**
Drag the folder into their "upload" page. The `_headers` file is picked up automatically.

Any static host works. The included service worker (`sw.js`) adds the security headers that enable multi-threading, so the AI runs faster even on hosts like GitHub Pages that can't set headers.

## Speed (measured)

| Device | 28-second clip |
|---|---|
| Weak 2-core cloud machine, processor only | about 40 s |
| Typical laptop, processor only | roughly the clip's length or a little more |
| Computer with a graphics card (Chrome / Edge) | a few seconds |

Phones work, but they're slower and have less memory. For long lectures, Remuz Desktop is the better tool.

## Quality (measured)

Tested with speech in English, Malayalam and Arabic over music with drums, bass, chords and a melody. Results are measured against the clean speech:

| Music level | Before | After Remuz |
|---|---|---|
| As loud as the voice | −2 to −1 dB | 17 to 18 dB |
| 10 dB quieter than the voice | 8 to 9 dB | 22 to 23 dB |

In the parts with no speech, the music is cut by about 50 dB (effectively silent). The browser engine gives the same result as Demucs in PyTorch: the two outputs agree to more than 70 dB.

## Good to know

- Singing counts as voice: in a song or nasheed, the singing stays and only the instruments go.
- WebM or VP9 videos come back as MP4 with the original VP9 picture. Some phones and WhatsApp prefer H.264; Remuz Desktop converts those.
- Each visitor's browser needs roughly 3–4× the file's audio length in memory, plus the model. Files of an hour or more are best done with Remuz Desktop.

## How it works

| File | Role |
|---|---|
| `js/app.js` | Page, languages, file list |
| `js/worker.js` | Runs in the background: decodes, separates, encodes |
| `js/engine.js` | Feeds the model 7.8-second pieces and blends them, exactly like Demucs `apply_model` |
| `js/dsp.js` | Demucs' spectrogram maths in JavaScript (checked against PyTorch to within 1e-6) |
| `js/resample.js` | Converts 48 kHz (and other rates) to the model's 44.1 kHz |
| `js/config.js` | Which AI model to download, with its checksum |
| `sw.js` | Offline support and multi-threading |

To serve the model from your own place (recommended for a long-lived public site), upload `htdemucs.onnx` to your own Hugging Face repository and change the address in `js/config.js`.

## Licence

MIT. See `LICENSE`, and see `THIRD_PARTY_NOTICES.md` for the components Remuz Web uses.
