// The AI model: Meta's HTDemucs (MIT licence), packed by tools/make_model.py into
// 8-bit pieces served from this site (model/). Every piece is SHA-256 checked.
export const MODEL = {
  base: new URL('../model/', import.meta.url).href,
  runtime: new URL('../vendor/ort-wasm-simd-threaded.asyncify.wasm.gz', import.meta.url).href,
  runtimeSize: 7103195,
  runtimeSha256: '72c5bac4e675084d00726868ebcf4897bcd31b704d7de4d323a1bf0c507fc62f',   // update both if vendor/ changes (tests/e2e.cjs checks them)
  cache: 'remuz-model-v3',
};
