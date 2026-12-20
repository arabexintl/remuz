// ReMuz Web - background worker. Everything happens here, inside the visitor's
// browser: reading the file, the AI, and writing the new file. Nothing is uploaded.

import * as ort from '../vendor/ort.webgpu.bundle.min.mjs';
import {
  Input, BlobSource, ALL_FORMATS, AudioSampleSink, EncodedPacketSink, Output,
  Mp4OutputFormat, WebMOutputFormat, Mp3OutputFormat, WavOutputFormat, BufferTarget,
  EncodedVideoPacketSource, AudioSampleSource, AudioSample, canEncodeAudio, QUALITY_HIGH,
} from '../vendor/mediabunny.min.mjs';
import { registerAacEncoder } from '../vendor/mediabunny-aac-encoder.min.mjs';
import { registerMp3Encoder } from '../vendor/mediabunny-mp3-encoder.min.mjs';
import { createSession, separateVoice } from './engine.js';
import { Resampler } from './resample.js';
import { SR } from './dsp.js';
import { MODEL } from './config.js';

const VENDOR = new URL('../vendor/', import.meta.url).href;
globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = VENDOR + 'mediabunny-aac-encoder.worker.js';
globalThis[Symbol.for('@mediabunny/mp3-encoder:workerUrl')] = VENDOR + 'mediabunny-mp3-encoder.worker.js';
ort.env.wasm.wasmPaths = VENDOR;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, navigator.hardwareConcurrency || 4) : 1;

let model = null;          // { session, provider }
let cancelled = false;
let encodersReady = null;
let forceCpu = false;      // set by ?engine=cpu on the page, for troubleshooting
let gpuFailed = false;     // the graphics card failed once: use the processor from then on

const post = (msg, transfer) => self.postMessage(msg, transfer || []);
setInterval(() => post({ type: 'alive' }), 10000);   // lets the page notice if this worker is killed
class UserError extends Error { constructor(code, detail = '') { super(detail || code); this.code = code; this.detail = detail; } }

self.onmessage = async ({ data }) => {
  if (data.type === 'cancel') { cancelled = true; return; }
  if (data.type === 'status') {
    try { post({ type: 'status', missing: await missingBytes() }); }
    catch { post({ type: 'status', missing: null }); }
    return;
  }
  if (data.type === 'delete') {
    try { await model?.session.release(); } catch { /* ignore */ }
    model = null;
    try { await caches.delete(MODEL.cache); } catch { /* ignore */ }
    post({ type: 'deleted' });
    return;
  }
  if (data.type === 'job') {
    cancelled = false;
    forceCpu = !!data.forceCpu || gpuFailed;
    try {
      let result;
      try {
        result = await runJob(data);
      } catch (e) {
        if (cancelled || e.code || model?.provider !== 'webgpu') throw e;
        // The graphics card failed (driver problem, lost device, too little GPU memory):
        // switch to the processor for the rest of this visit and try the file again.
        const old = model.session;
        model = null; forceCpu = true; gpuFailed = true;
        await Promise.race([old.release().catch(() => {}), sleep(2000)]);
        post({ type: 'progress', id: data.id, stage: 'switching', progress: 0 });
        result = await runJob(data);
      }
      post({ type: 'done', id: data.id, ...result }, [result.buffer]);
    } catch (e) {
      const code = cancelled ? 'cancelled' : (e.code || 'failed');
      post({ type: 'error', id: data.id, code, detail: e.code ? e.detail : String(e?.message || e).slice(0, 300) });
    }
  }
};

// ------------------------------------------------------------------ model
// Downloads (once) the 8-bit model pieces and the compressed AI runtime, a few at a
// time with automatic retries. Every finished piece is saved in the browser, so an
// interrupted download continues where it stopped, and later visits need no data.
const PARALLEL = 3;
const RETRIES = 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function openCache() {
  try {
    if (!('caches' in self)) return null;
    for (const old of await caches.keys()) if (old.startsWith('remuz-model-') && old !== MODEL.cache) await caches.delete(old);
    return await caches.open(MODEL.cache);
  } catch { return null; }
}

async function getManifest(cache) {
  const url = MODEL.base + 'manifest.json';
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    try { await cache?.put(url, new Response(text)); } catch { /* ignore */ }
    return JSON.parse(text);
  } catch (e) {
    const saved = await cache?.match(url);
    if (saved) return JSON.parse(await saved.text());
    throw new UserError('model_download', String(e?.message || e));
  }
}

/** The files the AI needs: [{url, size, sha256?}] */
function needed(manifest) {
  return [
    { url: MODEL.runtime, size: MODEL.runtimeSize, sha256: MODEL.runtimeSha256 },
    { url: MODEL.base + manifest.graph.file, size: manifest.graph.size, sha256: manifest.graph.sha256 },
    ...manifest.parts.map((p) => ({ url: MODEL.base + p.file, size: p.size, sha256: p.sha256 })),
  ];
}

/** How many bytes still have to be downloaded (0 when everything is saved). */
async function missingBytes() {
  const cache = await openCache();
  const manifest = await getManifest(cache);
  let missing = 0;
  for (const f of needed(manifest)) if (!(cache && await cache.match(f.url))) missing += f.size;
  return missing;
}

async function fetchFile(f) {
  let lastError;
  for (let attempt = 0; attempt < RETRIES; attempt++) {
    if (cancelled) throw new UserError('cancelled');
    try {
      const r = await fetch(f.url, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = new Uint8Array(await r.arrayBuffer());
      if (f.sha256 && (await hex(buf)) !== f.sha256) throw new Error('checksum mismatch');
      return buf;
    } catch (e) {
      lastError = e;
      await sleep(Math.min(15000, 1000 * 2 ** attempt));        // 1, 2, 4, 8, 15, 15 s
    }
  }
  throw new UserError('model_download', String(lastError?.message || lastError));
}

async function gunzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function downloadAll(id, cache, files) {
  const total = files.reduce((a, f) => a + f.size, 0);
  let got = 0, next = 0;
  const out = new Array(files.length);
  const report = () => post({ type: 'progress', id, stage: 'model', progress: Math.min(99, Math.floor((got / total) * 100)),
    mb: [Math.round(got / 1e6), Math.round(total / 1e6)] });
  const work = async () => {
    while (next < files.length) {
      const i = next++, f = files[i];
      const saved = cache ? await cache.match(f.url) : null;
      let buf = saved ? new Uint8Array(await saved.arrayBuffer()) : null;
      if (buf && (buf.length !== f.size || (f.sha256 && (await hex(buf)) !== f.sha256))) buf = null;   // damaged copy
      if (!buf) {
        buf = await fetchFile(f);
        try { await cache?.put(f.url, new Response(buf)); } catch { /* storage full: still works, just not offline */ }
      }
      out[i] = buf;
      got += f.size;
      report();
    }
  };
  report();
  await Promise.all(Array.from({ length: PARALLEL }, work));
  return out;
}

/** Rebuilds the float32 weights from int8 values and per-channel scales. */
function rebuildWeights(manifest, blob) {
  const fp32 = new Float32Array(manifest.fp32_size / 4);
  for (const t of manifest.tensors) {
    const q = new Int8Array(blob.buffer, t.q, t.rows * t.cols);
    const s = new Float32Array(blob.buffer, t.s, t.rows);
    const o = t.offset / 4;
    for (let r = 0; r < t.rows; r++) {
      const scale = s[r], base = r * t.cols;
      for (let c = 0; c < t.cols; c++) fp32[o + base + c] = q[base + c] * scale;
    }
  }
  return new Uint8Array(fp32.buffer);
}

async function buildSession(manifest, files) {
  // Peak memory matters on phones: each compressed piece is unpacked straight into
  // one buffer and released right away; the 8-bit buffer is dropped once the
  // float32 weights exist, and those are dropped once the AI has copied them.
  ort.env.wasm.wasmBinary = (await gunzip(files[0])).buffer;
  files[0] = null;
  const graph = await gunzip(files[1]);
  files[1] = null;
  let blob = new Uint8Array(manifest.blob_size), at = 0;
  for (let i = 2; i < files.length; i++) {
    const piece = await gunzip(files[i]);
    files[i] = null;
    blob.set(piece, at); at += piece.length;
  }
  let weights = rebuildWeights(manifest, blob);
  blob = null;
  const useGpu = !forceCpu && await hasRealGpu();
  const session = await createSession(ort, graph, useGpu ? ['webgpu', 'wasm'] : ['wasm'],
    { externalData: [{ path: manifest.weights_file, data: weights }] });
  weights = null;
  return session;
}

async function loadModel(id) {
  if (model) return model;
  post({ type: 'progress', id, stage: 'model', progress: 0 });
  const cache = await openCache();
  let manifest, files;
  try {
    manifest = await getManifest(cache);
    files = await downloadAll(id, cache, needed(manifest));
  } catch (e) {
    if (e instanceof UserError) throw e;
    throw new UserError('model_download', String(e?.message || e));
  }
  post({ type: 'progress', id, stage: 'model', progress: 100 });
  try {
    model = await buildSession(manifest, files);
  } catch (e) {
    const msg = String(e?.message || e);
    // Out of memory: keep the saved AI. Anything else: the saved copy may be bad,
    // so remove it and the next try downloads a fresh one.
    if (/memory|alloc/i.test(msg)) throw new UserError('memory', msg.slice(0, 200));
    try { await caches.delete(MODEL.cache); } catch { /* ignore */ }
    throw new UserError('failed', msg.slice(0, 200));
  } finally {
    files = null;
  }
  post({ type: 'device', provider: model.provider });
  return model;
}

/** True only for a hardware GPU: software stand-ins (SwiftShader etc.) are far slower than the CPU path. */
async function hasRealGpu() {
  if (forceCpu || !('gpu' in navigator)) return false;
  // Phones and tablets: their graphics chips are far too weak for this AI, and
  // "Desktop site" mode hides the phone from the user agent, so also look at the
  // touch screen and the chip maker.
  const ua = navigator.userAgent || '';
  if (navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/i.test(ua)) return false;
  if (navigator.maxTouchPoints > 1 && /Linux|Mac/i.test(ua) && !/Windows|CrOS/i.test(ua)) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return false;
    const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : {});
    if (adapter.isFallbackAdapter || info.isFallbackAdapter) return false;
    const name = `${info.vendor || ''} ${info.architecture || ''} ${info.device || ''} ${info.description || ''}`.toLowerCase();
    return !/swiftshader|llvmpipe|software|basic render|arm|mali|qualcomm|adreno|img-tec|imagination|powervr|samsung|xclipse/.test(name);
  } catch { return false; }
}

// ------------------------------------------------------------------ audio in
/** Growable 16-bit stereo store at 44.1 kHz (half the memory of floats). */
class Track {
  constructor(estimate) { this.l = new Int16Array(estimate); this.r = new Int16Array(estimate); this.length = 0; }
  push(l, r) {
    const n = l.length;
    if (this.length + n > this.l.length) {
      const cap = Math.max(this.l.length * 2, this.length + n);
      const nl = new Int16Array(cap), nr = new Int16Array(cap);
      nl.set(this.l.subarray(0, this.length)); nr.set(this.r.subarray(0, this.length));
      this.l = nl; this.r = nr;
    }
    for (let i = 0; i < n; i++) {
      this.l[this.length + i] = Math.max(-32768, Math.min(32767, Math.round(l[i] * 32767)));
      this.r[this.length + i] = Math.max(-32768, Math.min(32767, Math.round(r[i] * 32767)));
    }
    this.length += n;
  }
  channel(c, start, n) {
    const src = c === 0 ? this.l : this.r, out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = src[start + i] / 32767;
    return out;
  }
}

async function decodeAudio(audioTrack, duration, id) {
  const track = new Track(Math.ceil((duration || 60) * SR) + SR);
  let resampler = null, s = 0, s2 = 0, firstTs = null;
  const sink = new AudioSampleSink(audioTrack);
  for await (const sample of sink.samples()) {
    if (cancelled) { sample.close(); throw new UserError('cancelled'); }
    if (firstTs === null) firstTs = sample.timestamp;
    const ch = sample.numberOfChannels, n = sample.numberOfFrames;
    if (!resampler) resampler = new Resampler(sample.sampleRate, SR, 2);
    const planes = [];
    for (let c = 0; c < Math.min(ch, 2); c++) {
      const p = new Float32Array(n);
      sample.copyTo(p, { planeIndex: c, format: 'f32-planar' });
      planes.push(p);
    }
    if (ch === 1) planes.push(planes[0]);              // mono: same sound on both sides
    sample.close();
    const [l, r] = resampler.process(planes);
    for (let i = 0; i < l.length; i++) { const m = (l[i] + r[i]) / 2; s += m; s2 += m * m; }
    track.push(l, r);
    if (duration) post({ type: 'progress', id, stage: 'reading', progress: Math.min(99, Math.round(((sample.timestamp - firstTs) / duration) * 100)) });
  }
  if (resampler) {
    const [l, r] = resampler.process([new Float32Array(0), new Float32Array(0)], true);
    for (let i = 0; i < l.length; i++) { const m = (l[i] + r[i]) / 2; s += m; s2 += m * m; }
    track.push(l, r);
  }
  const n = track.length;
  if (n < SR * 0.1) throw new UserError('no_audio');
  const mean = s / n;
  const std = Math.max(Math.sqrt(Math.max(s2 / n - mean * mean, 0) * n / Math.max(n - 1, 1)), 1e-8);
  return { track, stats: { mean, std }, firstTs: firstTs || 0 };
}

// ------------------------------------------------------------------ the job
async function ensureEncoders() {
  if (!encodersReady) encodersReady = (async () => {
    if (!(await canEncodeAudio('aac'))) registerAacEncoder();
    if (!(await canEncodeAudio('mp3'))) registerMp3Encoder();
  })();
  return encodersReady;
}

async function runJob({ id, file, format }) {
  post({ type: 'progress', id, stage: 'reading', progress: 0 });
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let audioTrack, videoTrack;
  try {
    audioTrack = await input.getPrimaryAudioTrack();
    videoTrack = await input.getPrimaryVideoTrack();
  } catch (e) {
    throw new UserError('unreadable', String(e?.message || e).slice(0, 200));
  }
  if (!audioTrack) throw new UserError('no_audio');
  if (!(await audioTrack.canDecode())) throw new UserError('unsupported', audioTrack.codec || '');
  const duration = await input.computeDuration().catch(() => 0);

  const [{ session }] = await Promise.all([loadModel(id), ensureEncoders()]);
  const { track, stats, firstTs } = await decodeAudio(audioTrack, duration, id);
  post({ type: 'progress', id, stage: 'removing', progress: 0, eta: null, part: 0, parts: Math.max(1, Math.ceil(track.length / (0.75 * 343980))) });

  // ---- choose the output container and audio codec
  let outFormat, audioCodec, ext, mime;
  if (videoTrack) {
    const mp4 = new Mp4OutputFormat({ fastStart: 'in-memory' });
    if (mp4.getSupportedVideoCodecs().includes(videoTrack.codec)) {
      outFormat = mp4; audioCodec = 'aac'; ext = 'mp4'; mime = 'video/mp4';
    } else {
      outFormat = new WebMOutputFormat(); audioCodec = 'opus'; ext = 'webm'; mime = 'video/webm';
    }
  } else if (format === 'wav') {
    outFormat = new WavOutputFormat(); audioCodec = 'pcm-s16'; ext = 'wav'; mime = 'audio/wav';
  } else if (format === 'm4a') {
    outFormat = new Mp4OutputFormat({ fastStart: 'in-memory' }); audioCodec = 'aac'; ext = 'm4a'; mime = 'audio/mp4';
  } else {
    outFormat = new Mp3OutputFormat(); audioCodec = 'mp3'; ext = 'mp3'; mime = 'audio/mpeg';
  }

  const output = new Output({ format: outFormat, target: new BufferTarget() });
  let videoSource = null;
  if (videoTrack) {
    videoSource = new EncodedVideoPacketSource(videoTrack.codec);
    output.addVideoTrack(videoSource, { rotation: videoTrack.rotation });
  }
  const audioSource = new AudioSampleSource(audioCodec.startsWith('pcm')
    ? { codec: audioCodec } : { codec: audioCodec, bitrate: QUALITY_HIGH });
  output.addAudioTrack(audioSource);
  await output.start();

  // ---- copy the picture untouched, in parallel with the voice
  const copyVideo = (async () => {
    if (!videoTrack) return;
    const sink = new EncodedPacketSink(videoTrack);
    const decoderConfig = await videoTrack.getDecoderConfig();
    let first = true;
    for await (const packet of sink.packets()) {
      if (cancelled) throw new UserError('cancelled');
      await videoSource.add(packet, first ? { decoderConfig } : undefined);
      first = false;
    }
    videoSource.close();
  })();

  let written = 0;
  const writeVoice = (async () => {
    await separateVoice({
      ort, session, track, stats,
      isCancelled: () => cancelled,
      firstPartLimitMs: model.provider === 'webgpu' ? 45000 : 0,
      onProgress: (p, eta, part, parts) => post({ type: 'progress', id, stage: 'removing', progress: Math.round(p * 100), eta, part, parts }),
      emit: async (l, r) => {
        const data = new Float32Array(l.length * 2);
        for (let i = 0; i < l.length; i++) {
          data[i] = Math.max(-1, Math.min(1, l[i]));
          data[l.length + i] = Math.max(-1, Math.min(1, r[i]));
        }
        const sample = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: firstTs + written / SR });
        written += l.length;
        try { await audioSource.add(sample); } finally { sample.close(); }
      },
    });
    audioSource.close();
  })();

  try {
    await Promise.all([copyVideo, writeVoice]);
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  post({ type: 'progress', id, stage: 'saving', progress: 100 });
  await output.finalize();
  const buffer = output.target.buffer;
  return { buffer, ext, mime, isVideo: !!videoTrack, duration: track.length / SR };
}
