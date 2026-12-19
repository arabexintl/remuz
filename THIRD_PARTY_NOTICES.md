# Third-party software

ReMuz Web's own code is MIT-licensed (see `LICENSE`). The site also includes, or
downloads, the open-source components below. Each keeps its own licence.

| Component | Where | Used for | Licence |
|---|---|---|---|
| [Demucs / HTDemucs](https://github.com/facebookresearch/demucs) by Meta AI Research | AI model, downloaded on first use | Separating voice from music | MIT |
| [htdemucs-onnx](https://huggingface.co/Ghilda/htdemucs-onnx) (ONNX conversion of the official weights), packed to 8-bit by `tools/make_model.py` | `model/` | Running Demucs in browsers | MIT |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft | `vendor/ort*` | Running the AI model (WebGPU / WebAssembly) | MIT |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | `vendor/mediabunny.min.mjs` | Reading and writing MP4, WebM, MP3, WAV | MPL-2.0 |
| [@mediabunny/aac-encoder](https://github.com/Vanilagy/mediabunny) (contains FFmpeg's AAC encoder) | `vendor/mediabunny-aac-encoder*` | AAC audio where the browser lacks it | MPL-2.0 (encoder: LGPL-2.1+) |
| [IBM Plex Sans, IBM Plex Sans Arabic](https://github.com/IBM/plex), [Noto Sans Malayalam](https://github.com/notofonts/malayalam) (via Fontsource) | `fonts/` | Text in English, Arabic and Malayalam | SIL Open Font License 1.1 (`fonts/OFL.txt`) |
| [@mediabunny/mp3-encoder](https://github.com/Vanilagy/mediabunny) (contains LAME) | `vendor/mediabunny-mp3-encoder*` | MP3 output | MPL-2.0 (LAME: LGPL-2.0+) |

The `vendor/` files are unmodified builds from npm, except that the two encoder
modules import Mediabunny from `./mediabunny.min.mjs` instead of the bare name
`mediabunny`, and the ONNX Runtime WebAssembly file is stored gzip-compressed. The source code of all these components is available at the links above.
