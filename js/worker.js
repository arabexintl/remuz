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

const post = (msg, transfer) => self.postMessage(msg, transfer || []);
class UserError extends Error { constructor(code, detail = '') { super(detail || code); this.code = code; this.detail = detail; } }

self.onmessage = async ({ data }) => {
  if (data.type === 'cancel') { cancelled = true; return; }
  if (data.type === 'job') {
    cancelled = false;
    forceCpu = !!data.forceCpu;
    try {
      const result = await runJob(data);
      post({ type: 'done', id: data.id, ...result }, [result.buffer]);
    } catch (e) {
      const code = cancelled ? 'cancelled' : (e.code || 'failed');
      post({ type: 'error', id: data.id, code, detail: e.code ? e.detail : String(e?.message || e).slice(0, 300) });
    }
  }
};

// ------------------------------------------------------------------ model
// The model (~170 MB) is downloaded in 8 MB pieces, a few at a time. A piece that
// fails is retried automatically, and every finished piece is saved in the browser,
// so an interrupted download (mobile data, weak Wi-Fi) continues where it stopped.
const PART = 8 * 1024 * 1024;
const PARALLEL = 3;
const RETRIES = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const partKey = (i) => `${MODEL.url}?part=${i}`;

async function fetchPart(i, start, end) {
  let lastError;
  for (let attempt = 0; attempt < RETRIES; attempt++) {
    if (cancelled) throw new UserError('cancelled');
    try {
      const r = await fetch(MODEL.url, { mode: 'cors', cache: 'no-store', headers: { Range: `bytes=${start}-${end - 1}` } });
      if (r.status !== 206 && r.status !== 200) throw new Error(`HTTP ${r.status}`);
      let buf = new Uint8Array(await r.arrayBuffer());
      if (r.status === 200) buf = buf.subarray(start, end);      // server ignored the range
      if (buf.length !== end - start) throw new Error(`short piece ${buf.length}/${end - start}`);
      return buf;
    } catch (e) {
      lastError = e;
      await sleep(Math.min(15000, 1000 * 2 ** attempt));        // 1, 2, 4, 8, 15, 15 s
    }
  }
  throw new UserError('model_download', String(lastError?.message || lastError));
}

async function downloadModel(id, cache) {
  const total = MODEL.size;
  const count = Math.ceil(total / PART);
  const bytes = new Uint8Array(total);
  let got = 0, next = 0;
  const report = () => post({ type: 'progress', id, stage: 'model', progress: Math.min(99, Math.floor((got / total) * 100)) });
  const work = async () => {
    while (next < count) {
      const i = next++;
      const start = i * PART, end = Math.min(total, start + PART);
      const saved = cache ? await cache.match(partKey(i)) : null;
      let piece = saved ? new Uint8Array(await saved.arrayBuffer()) : null;
      if (!piece || piece.length !== end - start) {
        piece = await fetchPart(i, start, end);
        try { await cache?.put(partKey(i), new Response(piece)); } catch { /* storage full: still works, just not offline */ }
      }
      bytes.set(piece, start);
      got += piece.length;
      report();
    }
  };
  report();
  await Promise.all(Array.from({ length: PARALLEL }, work));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== MODEL.sha256) {
    if (cache) for (let i = 0; i < count; i++) await cache.delete(partKey(i));   // start clean next time
    throw new UserError('model_corrupt', hex.slice(0, 12));
  }
  return bytes;
}

async function loadModel(id) {
  if (model) return model;
  post({ type: 'progress', id, stage: 'model', progress: 0 });
  let cache = null;
  try {
    if ('caches' in self) {
      cache = await caches.open(MODEL.cache);
      for (const old of await caches.keys()) if (old.startsWith('remuz-model-') && old !== MODEL.cache) await caches.delete(old);
    }
  } catch { cache = null; }
  let bytes;
  try {
    bytes = await downloadModel(id, cache);
  } catch (e) {
    if (e instanceof UserError) throw e;
    throw new UserError('model_download', String(e?.message || e));
  }
  post({ type: 'progress', id, stage: 'model', progress: 100 });
  const providers = (await hasRealGpu()) ? ['webgpu', 'wasm'] : ['wasm'];
  try {
    model = await createSession(ort, bytes, providers);
  } catch (e) {
    throw new UserError(/memory|alloc/i.test(String(e?.message || e)) ? 'memory' : 'failed', String(e?.message || e).slice(0, 200));
  }
  post({ type: 'device', provider: model.provider });
  return model;
}

/** True only for a hardware GPU: software stand-ins (SwiftShader etc.) are far slower than the CPU path. */
async function hasRealGpu() {
  if (forceCpu || !('gpu' in navigator)) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return false;
    const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : {});
    if (adapter.isFallbackAdapter || info.isFallbackAdapter) return false;
    const name = `${info.vendor || ''} ${info.architecture || ''} ${info.device || ''} ${info.description || ''}`.toLowerCase();
    return !/swiftshader|llvmpipe|software|basic render/.test(name);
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
  post({ type: 'progress', id, stage: 'removing', progress: 0, eta: null });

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
  const pending = [];
  const writeVoice = (async () => {
    await separateVoice({
      ort, session, track, stats,
      isCancelled: () => cancelled,
      onProgress: (p, eta) => post({ type: 'progress', id, stage: 'removing', progress: Math.round(p * 100), eta }),
      emit: (l, r) => {
        const data = new Float32Array(l.length * 2);
        for (let i = 0; i < l.length; i++) {
          data[i] = Math.max(-1, Math.min(1, l[i]));
          data[l.length + i] = Math.max(-1, Math.min(1, r[i]));
        }
        const sample = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: firstTs + written / SR });
        written += l.length;
        pending.push(audioSource.add(sample).finally(() => sample.close()));
      },
    });
    await Promise.all(pending);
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
