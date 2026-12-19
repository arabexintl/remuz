"""
Builds ReMuz Web's compact AI model package (model/) from the HTDemucs ONNX file.

  python tools/make_model.py path/to/htdemucs.onnx

Output (served from the site itself):
  model/graph.onnx.gz   the network layout (~0.5 MB), its weights stored externally
  model/w-NN.bin.gz     8-bit weights + per-channel scales, gzipped 8 MB pieces (~37 MB total)
  model/manifest.json   how to rebuild the float32 weights, sizes and SHA-256 checksums

Weights become int8 with one scale per output channel (symmetric). Measured on
English/Malayalam/Arabic speech over music: voice quality changes by at most
0.13 dB SI-SDR (inaudible) while the download shrinks from 174 MB to ~38 MB.
The browser turns them back into float32 before the model starts, so the AI
runs exactly as the original float model does, only with rounded weights.
"""
import gzip, hashlib, json, os, sys
import numpy as np
import onnx
from onnx import numpy_helper, external_data_helper

PART = 8 * 1024 * 1024
MIN_SIZE = 1024          # smaller tensors stay inside the graph, unchanged

src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "model")
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    os.remove(os.path.join(out, f))

model = onnx.load(src)
tensors, blob, fp32_offset = [], bytearray(), 0
for t in model.graph.initializer:
    a = numpy_helper.to_array(t)
    if a.dtype != np.float32 or a.size < MIN_SIZE:
        continue
    rows = a.shape[0] if a.ndim > 1 else 1
    flat = a.reshape(rows, -1)
    scale = np.abs(flat).max(1) / 127
    scale[scale == 0] = 1
    q = np.clip(np.round(flat / scale[:, None]), -127, 127).astype(np.int8)
    q_off = len(blob); blob += q.tobytes()
    while len(blob) % 4: blob.append(0)                     # keep scales 4-byte aligned
    s_off = len(blob); blob += scale.astype("<f4").tobytes()
    nbytes = a.size * 4
    tensors.append({"name": t.name, "rows": rows, "cols": int(flat.shape[1]),
                    "q": q_off, "s": s_off, "offset": fp32_offset, "length": nbytes})
    # Point the graph at an external float32 file the browser rebuilds in memory
    t.ClearField("raw_data"); t.ClearField("float_data")
    t.data_location = onnx.TensorProto.EXTERNAL
    del t.external_data[:]
    for k, v in (("location", "weights.bin"), ("offset", str(fp32_offset)), ("length", str(nbytes))):
        e = t.external_data.add(); e.key = k; e.value = v
    fp32_offset += nbytes

graph = model.SerializeToString()
with open(os.path.join(out, "graph.onnx.gz"), "wb") as f:
    f.write(gzip.compress(graph, 9, mtime=0))
parts = []
for i in range(0, len(blob), PART):
    piece = gzip.compress(bytes(blob[i:i + PART]), 9, mtime=0)
    name = f"w-{i // PART:02d}.bin.gz"
    with open(os.path.join(out, name), "wb") as f:
        f.write(piece)
    parts.append({"file": name, "size": len(piece), "raw_size": len(blob[i:i + PART]),
                  "sha256": hashlib.sha256(piece).hexdigest()})
manifest = {
    "version": 1,
    "source": "HTDemucs (Meta AI, MIT) via huggingface.co/Ghilda/htdemucs-onnx, int8 per-channel weights",
    "source_sha256": hashlib.sha256(open(src, "rb").read()).hexdigest(),
    "graph": {"file": "graph.onnx.gz", "size": os.path.getsize(os.path.join(out, "graph.onnx.gz")),
              "sha256": hashlib.sha256(open(os.path.join(out, "graph.onnx.gz"), "rb").read()).hexdigest()},
    "weights_file": "weights.bin", "fp32_size": fp32_offset, "blob_size": len(blob),
    "parts": parts, "tensors": tensors,
}
with open(os.path.join(out, "manifest.json"), "w") as f:
    json.dump(manifest, f, separators=(",", ":"))
total = manifest["graph"]["size"] + sum(p["size"] for p in parts)
print(f"{len(tensors)} tensors, {len(parts)} pieces, download {total / 1e6:.1f} MB (float32 {fp32_offset / 1e6:.1f} MB)")
