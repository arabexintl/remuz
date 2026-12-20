// ReMuz Web - voice separation engine.
// Reproduces demucs.apply.apply_model(split=True, overlap=0.25, shifts=0) plus the
// whole-track normalisation of `demucs.separate`, around the HTDemucs ONNX graph.
// Works with onnxruntime-web (browser) and onnxruntime-node (tests).

import { spec, ispec, segmentWeight, SEGMENT, FREQS, FRAMES } from './dsp.js';

const OVERLAP = 0.25;
const VOCALS = 3;                       // source order: drums, bass, other, vocals

export async function createSession(ort, modelBytes, providers, extra = {}) {
  let lastError;
  for (const ep of providers) {
    try {
      const session = await ort.InferenceSession.create(modelBytes, {
        executionProviders: [ep],
        graphOptimizationLevel: 'all',
        ...extra,
      });
      return { session, provider: ep };
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/**
 * Separates the voice from a whole track.
 * track: { length, channel(c, start, n) -> Float32Array }  (44.1 kHz stereo source)
 * stats: { mean, std } of the mono mix over the whole track
 * emit(left, right): receives finished voice audio in order, piece by piece
 */
export async function separateVoice({ ort, session, track, stats, emit, onProgress, isCancelled, firstPartLimitMs = 0 }) {
  const total = track.length;
  const seg = SEGMENT;
  const stride = Math.floor((1 - OVERLAP) * seg);
  const weight = segmentWeight(seg);
  const [inMix, inMag] = session.inputNames;
  const outNames = session.outputNames;
  // freq branch output is 5-D [1, 4 sources, 4, 2048, 336]; time branch is [1, 4, 2, seg]
  const freqName = outNames.find((n) => /freq|^x$/.test(n)) ?? outNames[0];
  const timeName = outNames.find((n) => /time|^xt$/.test(n)) ?? outNames[1];

  const span = seg + stride;
  let accL = new Float32Array(span), accR = new Float32Array(span), accW = new Float32Array(span);
  let base = 0;                          // track position of acc[0]
  const offsets = [];
  for (let o = 0; o < total; o += stride) offsets.push(o);
  const { mean, std } = stats;
  const mixL = new Float32Array(seg), mixR = new Float32Array(seg);
  const started = Date.now();

  const flush = async (upTo) => {        // everything before `upTo` is final
    const n = upTo - base;
    if (n <= 0) return;
    const l = new Float32Array(n), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const w = accW[i] || 1;
      l[i] = (accL[i] / w) * std + mean;
      r[i] = (accR[i] / w) * std + mean;
    }
    accL.copyWithin(0, n); accL.fill(0, span - n);
    accR.copyWithin(0, n); accR.fill(0, span - n);
    accW.copyWithin(0, n); accW.fill(0, span - n);
    base = upTo;
    await emit(l, r);                    // waits while the encoder catches up
  };

  for (let k = 0; k < offsets.length; k++) {
    if (isCancelled()) throw new Error('cancelled');
    const off = offsets[k];
    await flush(off);
    const chunkLen = Math.min(seg, total - off);
    // TensorChunk.padded(): centre the chunk, filling with real neighbours or zeros
    const delta = seg - chunkLen;
    const start = off - Math.floor(delta / 2);
    const from = Math.max(0, start), to = Math.min(total, start + seg);
    mixL.fill(0); mixR.fill(0);
    if (to > from) {
      const l = track.channel(0, from, to - from), r = track.channel(1, from, to - from);
      for (let i = 0; i < to - from; i++) {
        mixL[from - start + i] = (l[i] - mean) / std;
        mixR[from - start + i] = (r[i] - mean) / std;
      }
    }
    const mag = spec(mixL, mixR);
    const mixData = new Float32Array(2 * seg);
    mixData.set(mixL, 0); mixData.set(mixR, seg);
    let run = session.run({
      [inMix]: new ort.Tensor('float32', mixData, [1, 2, seg]),
      [inMag]: new ort.Tensor('float32', mag, [1, 4, FREQS, FRAMES]),
    });
    if (k === 0 && firstPartLimitMs > 0) {
      // A weak or stuck graphics chip can take minutes (or forever) per part.
      // Give up on it quickly so the caller can switch to the processor.
      run = Promise.race([run, new Promise((_, reject) =>
        setTimeout(() => reject(new Error('graphics chip too slow')), firstPartLimitMs))]);
    }
    const out = await run;
    const freq = await tensorData(out[freqName]);
    const time = await tensorData(out[timeName]);
    const per = 4 * FREQS * FRAMES;
    const [fl, fr] = ispec(freq.subarray(VOCALS * per, (VOCALS + 1) * per), seg);
    const tOff = VOCALS * 2 * seg;
    for (const name of Object.keys(out)) out[name].dispose?.();

    // centre_trim back to the chunk, then weighted overlap-add
    const d = Math.floor(delta / 2);
    const at = off - base;
    for (let i = 0; i < chunkLen; i++) {
      const w = weight[i];
      accL[at + i] += (fl[d + i] + time[tOff + d + i]) * w;
      accR[at + i] += (fr[d + i] + time[tOff + seg + d + i]) * w;
      accW[at + i] += w;
    }
    const done = (k + 1) / offsets.length;
    const elapsed = (Date.now() - started) / 1000;
    onProgress(done, done > 0 ? (elapsed / done) * (1 - done) : null, k + 1, offsets.length);
  }
  await flush(total);
}

async function tensorData(t) {
  return t.location && t.location !== 'cpu' ? await t.getData() : t.data;
}
