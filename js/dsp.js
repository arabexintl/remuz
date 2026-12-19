// Remuz Web - signal processing that surrounds the HTDemucs network.
// A line-by-line JavaScript port of Demucs' own `_spec`, `_magnitude`, `_mask`
// and `_ispec` (demucs/htdemucs.py, demucs/spec.py), verified against PyTorch.

export const SR = 44100;
export const NFFT = 4096;
export const HOP = 1024;
export const SEGMENT = 343980;            // 7.8 s, the length the model was trained on
export const FREQS = 2048;                // NFFT/2 bins (the Nyquist bin is dropped)
export const FRAMES = Math.ceil(SEGMENT / HOP);   // 336

// ---------------------------------------------------------------- FFT (radix 2)
const LOG2N = Math.log2(NFFT);
const rev = new Uint32Array(NFFT);
for (let i = 0; i < NFFT; i++) {
  let r = 0;
  for (let b = 0; b < LOG2N; b++) r |= ((i >> b) & 1) << (LOG2N - 1 - b);
  rev[i] = r;
}
const cosT = new Float64Array(NFFT / 2), sinT = new Float64Array(NFFT / 2);
for (let i = 0; i < NFFT / 2; i++) {
  cosT[i] = Math.cos((2 * Math.PI * i) / NFFT);
  sinT[i] = Math.sin((2 * Math.PI * i) / NFFT);
}
// torch.hann_window(NFFT) is the *periodic* Hann window
const WINDOW = new Float64Array(NFFT);
for (let i = 0; i < NFFT; i++) WINDOW[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NFFT);

/** In-place complex FFT. sign = -1 forward, +1 inverse (unscaled). */
function fft(re, im, sign) {
  for (let i = 0; i < NFFT; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let size = 2; size <= NFFT; size <<= 1) {
    const half = size >> 1, step = NFFT / size;
    for (let start = 0; start < NFFT; start += size) {
      for (let k = 0, t = 0; k < half; k++, t += step) {
        const wr = cosT[t], wi = sign * sinT[t];
        const a = start + k, b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

// numpy/torch "reflect" padding (edge sample not repeated)
function reflectIndex(i, n) {
  if (n === 1) return 0;
  const period = 2 * (n - 1);
  i = ((i % period) + period) % period;
  return i < n ? i : period - i;
}

/**
 * HTDemucs._spec followed by _magnitude (cac) for one stereo segment.
 * left/right: Float32Array(SEGMENT). Returns Float32Array(4*FREQS*FRAMES), laid
 * out [L.re, L.im, R.re, R.im] x FREQS x FRAMES, exactly the model's `mag` input.
 */
export function spec(left, right) {
  const L = left.length;
  const pad = (HOP / 2) * 3;                       // 1536
  const le = Math.ceil(L / HOP);
  const padRight = pad + le * HOP - L;
  const n1 = L + pad + padRight;                   // after demucs pad1d(reflect)
  const center = NFFT / 2;                         // torch.stft center=True (reflect)
  const n2 = n1 + 2 * center;
  const nFrames = 1 + Math.floor((n2 - NFFT) / HOP);   // = le + 4
  const out = new Float32Array(4 * FREQS * le);
  const norm = 1 / Math.sqrt(NFFT);                // normalized=True
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT);

  [left, right].forEach((x, ch) => {
    // sample k of the doubly padded signal
    const sample = (k) => {
      const p1 = reflectIndex(k - center, n1);       // index into the pad1d output
      return x[reflectIndex(p1 - pad, L)];
    };
    for (let f = 2; f < 2 + le; f++) {               // demucs keeps frames [2, 2+le)
      const s0 = f * HOP;
      for (let i = 0; i < NFFT; i++) { re[i] = sample(s0 + i) * WINDOW[i]; im[i] = 0; }
      fft(re, im, -1);
      const t = f - 2;
      const baseRe = (2 * ch) * FREQS * le, baseIm = (2 * ch + 1) * FREQS * le;
      for (let k = 0; k < FREQS; k++) {               // bin NFFT/2 dropped
        out[baseRe + k * le + t] = re[k] * norm;
        out[baseIm + k * le + t] = im[k] * norm;
      }
    }
  });
  if (nFrames !== le + 4) throw new Error("frame count mismatch");
  return out;
}

/**
 * HTDemucs._mask (cac) + _ispec for ONE source.
 * m: Float32Array laid out [L.re, L.im, R.re, R.im] x FREQS x le (this source's
 * slice of the model's `freq` output). Returns [left, right] Float32Arrays(length).
 */
export function ispec(m, length, le = Math.ceil(length / HOP)) {
  const pad = (HOP / 2) * 3;
  const T = le + 4;                                  // F.pad(z, (2, 2)) on frames
  const outLen = HOP * Math.ceil(length / HOP) + 2 * pad;
  const center = NFFT / 2;
  const fullLen = NFFT + HOP * (T - 1);
  const scale = Math.sqrt(NFFT);                     // undo normalized=True
  // Window envelope (sum of squared windows), as torch.istft divides by it
  const env = new Float64Array(fullLen);
  for (let t = 0; t < T; t++) for (let i = 0; i < NFFT; i++) env[t * HOP + i] += WINDOW[i] * WINDOW[i];

  const re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  const result = [];
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float64Array(fullLen);
    const baseRe = (2 * ch) * FREQS * le, baseIm = (2 * ch + 1) * FREQS * le;
    for (let t = 2; t < 2 + le; t++) {               // padded frames are all zero
      const src = t - 2;
      // Hermitian spectrum: bins 0..2047 from the model, bin 2048 = 0 (F.pad)
      for (let k = 0; k < FREQS; k++) {
        re[k] = m[baseRe + k * le + src] * scale;
        im[k] = m[baseIm + k * le + src] * scale;
      }
      re[FREQS] = 0; im[FREQS] = 0;
      im[0] = 0;                                     // irfft ignores imag of DC
      for (let k = 1; k < FREQS; k++) { re[NFFT - k] = re[k]; im[NFFT - k] = -im[k]; }
      fft(re, im, +1);
      const s0 = t * HOP;
      for (let i = 0; i < NFFT; i++) acc[s0 + i] += (re[i] / NFFT) * WINDOW[i];
    }
    const y = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const j = center + pad + i;                    // istft centre trim, then demucs trim
      const e = env[j];
      y[i] = e > 1e-11 ? acc[j] / e : 0;
      if (j - center >= outLen) y[i] = 0;
    }
    result.push(y);
  }
  return result;
}

/** apply_model's triangular cross-fade weight for one segment. */
export function segmentWeight(n = SEGMENT) {
  const w = new Float32Array(n);
  const half = Math.floor(n / 2);
  for (let i = 0; i < half; i++) w[i] = i + 1;
  for (let i = half; i < n; i++) w[i] = n - i;
  let max = 0;
  for (let i = 0; i < n; i++) if (w[i] > max) max = w[i];
  for (let i = 0; i < n; i++) w[i] /= max;
  return w;
}
