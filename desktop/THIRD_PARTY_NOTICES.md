# Third-party software

ReMuz's own code is MIT-licensed (see `LICENSE`). It does not bundle the
programs below. The launcher downloads them from their official sources the
first time it runs, and each stays under its own licence.

| Component | Used for | Licence |
|---|---|---|
| [Demucs](https://github.com/facebookresearch/demucs) (Meta AI Research) and its pretrained `htdemucs` / `htdemucs_ft` weights | The AI that separates voice from music | MIT |
| [PyTorch](https://pytorch.org) | Runs the AI model | BSD-3-Clause |
| [FFmpeg](https://ffmpeg.org) via [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) | Reading and writing video/audio | FFmpeg: GPL/LGPL (the bundled build includes GPL parts); imageio-ffmpeg: BSD-2-Clause |
| [Flask](https://flask.palletsprojects.com) | The local web interface | BSD-3-Clause |
| [python-soundfile](https://github.com/bastibe/python-soundfile) / libsndfile | Reading and writing WAV | BSD-3-Clause / LGPL-2.1 |
| [NumPy](https://numpy.org) | Audio maths | BSD-3-Clause |
| [uv](https://github.com/astral-sh/uv) (Astral) | One-click install of Python and the above | MIT / Apache-2.0 |

If you redistribute a packaged build that *includes* FFmpeg (for example, an
offline installer), you must follow FFmpeg's licence terms. In practice, that
means including its licence text and making its source available.
