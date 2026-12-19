// Streaming windowed-sinc resampler (Blackman window, polyphase table).
// Converts any input sample rate (most often 48 kHz in videos) to 44.1 kHz.

const HALF = 16;            // zero crossings on each side
const PHASES = 512;         // table resolution between input samples

export class Resampler {
  constructor(inRate, outRate, channels) {
    this.ratio = inRate / outRate;              // input samples per output sample
    this.channels = channels;
    this.passthrough = inRate === outRate;
    const cutoff = Math.min(1, outRate / inRate) * 0.96;
    this.cutoff = cutoff;
    this.half = Math.ceil(HALF / cutoff);       // taps per side, widened when downsampling
    const taps = 2 * this.half;
    this.table = new Float32Array((PHASES + 1) * taps);
    for (let p = 0; p <= PHASES; p++) {
      const frac = p / PHASES;
      for (let k = 0; k < taps; k++) {
        const x = k - this.half + 1 - frac;     // distance from the output position
        const t = x * cutoff;
        const sinc = t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
        const w = x / this.half;                // window over [-1, 1]
        const win = Math.abs(w) >= 1 ? 0 :
          0.42 + 0.5 * Math.cos(Math.PI * w) + 0.08 * Math.cos(2 * Math.PI * w);
        this.table[p * taps + k] = cutoff * sinc * win;
      }
    }
    // Input history per channel; starts with `half` zeros so output aligns with input
    this.buf = Array.from({ length: channels }, () => new Float32Array(this.half));
    this.pos = this.half;                       // position (in buf) of next output sample
  }

  /** planes: array of Float32Array (one per channel). Returns array of Float32Array. */
  process(planes, final = false) {
    if (this.passthrough) return planes.map((p) => p.slice());
    const taps = 2 * this.half;
    const n = planes[0].length;
    const tail = final ? this.half : 0;
    this.buf = this.buf.map((old, c) => {
      const b = new Float32Array(old.length + n + tail);
      b.set(old);
      b.set(planes[c], old.length);
      return b;
    });
    const len = this.buf[0].length;
    const outArr = [];
    let count = 0;
    // Need samples up to floor(pos) + half
    const maxOut = Math.max(0, Math.floor((len - this.half - 1 - this.pos) / this.ratio) + 1);
    for (let c = 0; c < this.channels; c++) outArr.push(new Float32Array(maxOut));
    let pos = this.pos;
    while (count < maxOut) {
      const i = Math.floor(pos);
      if (i + this.half >= len) break;
      const frac = pos - i;
      const pf = frac * PHASES;
      const p0 = Math.floor(pf), a = pf - p0;
      const t0 = p0 * taps, t1 = t0 + taps;
      const start = i - this.half + 1;
      for (let c = 0; c < this.channels; c++) {
        const b = this.buf[c];
        let s = 0;
        for (let k = 0; k < taps; k++) {
          const w = this.table[t0 + k] + a * (this.table[t1 + k] - this.table[t0 + k]);
          s += b[start + k] * w;
        }
        outArr[c][count] = s;
      }
      count++;
      pos += this.ratio;
    }
    // Keep only the history still needed
    const keepFrom = Math.max(0, Math.floor(pos) - this.half + 1);
    this.buf = this.buf.map((b) => b.slice(keepFrom));
    this.pos = pos - keepFrom;
    return outArr.map((a) => a.subarray(0, count));
  }
}
