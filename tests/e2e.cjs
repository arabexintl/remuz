// ReMuz Web end-to-end test, run in a real (headless) Chromium.
//   node tests/e2e.cjs [url]          default url: http://localhost:8770/
// Needs tests/.out/media from tests/make_media.py. Writes tests/.out/report.json
// and screenshots; exits with code 1 if any check fails.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const URL_ = process.argv[2] || 'http://localhost:8770/';
const OUT = path.join(__dirname, '.out');
const MEDIA = path.join(OUT, 'media');
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); };

function decode(file) {   // -> mono Float32Array at 44.1 kHz
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
}
function sisdr(est, ref) {  // best over small time offsets (codec delay)
  let best = -99;
  for (let lag = -64; lag <= 64; lag += 1) {
    let dot = 0, rr = 0;
    const n = Math.min(ref.length, est.length - Math.max(0, lag));
    for (let i = Math.max(0, -lag); i < n; i++) { const e = est[i + lag]; dot += e * ref[i]; rr += ref[i] * ref[i]; }
    const a = dot / rr; let s = 0, err = 0;
    for (let i = Math.max(0, -lag); i < n; i++) { const t = a * ref[i], e = est[i + lag] - t; s += t * t; err += e * e; }
    const v = 10 * Math.log10(s / err);
    if (v > best) best = v;
  }
  return best;
}
const probe = (file) => execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name:format=duration', '-of', 'json', file]).toString();

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  {
    const root = path.join(__dirname, '..');
    const cfg = fs.readFileSync(path.join(root, 'js/config.js'), 'utf8');
    const gz = fs.readFileSync(path.join(root, 'vendor/ort-wasm-simd-threaded.asyncify.wasm.gz'));
    const sha = require('crypto').createHash('sha256').update(gz).digest('hex');
    check('config matches AI runtime file (size + checksum)', cfg.includes(`runtimeSize: ${gz.length}`) && cfg.includes(sha));
    const man = JSON.parse(fs.readFileSync(path.join(root, 'model/manifest.json'), 'utf8'));
    const okParts = man.parts.every((p) => { const b = fs.readFileSync(path.join(root, 'model', p.file)); return b.length === p.size && require('crypto').createHash('sha256').update(b).digest('hex') === p.sha256; });
    check('model pieces match manifest', okParts);
  }
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text().slice(0, 200)); });

  try {
    await page.goto(URL_);
    await page.waitForTimeout(3500);
    check('page loads with title', /ReMuz/.test(await page.title()), await page.title());
    check('speed-up mode on (cross-origin isolated)', await page.evaluate(() => crossOriginIsolated));

    // every translated text is present in all languages
    for (const l of ['ml', 'ar', 'en']) {
      await page.click(`[data-lang=${l}]`);
      const missing = await page.evaluate(() => [...document.querySelectorAll('[data-t]')].filter((e) => !e.textContent.trim() || e.textContent === e.dataset.t).map((e) => e.dataset.t));
      check(`texts complete (${l})`, missing.length === 0, missing.join(','));
    }
    check('Arabic switches to right-to-left', await page.evaluate(() => { document.querySelector('[data-lang=ar]').click(); return document.documentElement.dir === 'rtl'; }));
    await page.click('[data-lang=en]');

    // first use: asks before downloading the AI
    const files = ['lecture.mp4', 'clip.webm', 'ക്ലാസ്.mp3', 'mono22k.wav', 'silent.mp4'];
    await page.setInputFiles('#file', files.map((f) => ({ name: f, mimeType: 'application/octet-stream', buffer: fs.readFileSync(path.join(MEDIA, f)) })));
    const dlg = await page.waitForSelector('dialog[open]', { timeout: 20000 }).catch(() => null);
    const consentText = dlg ? await page.textContent('#consentYes') : '';
    check('asks before the one-time AI download', !!dlg, consentText);
    const mb = parseInt((consentText.match(/\d+/) || ['0'])[0], 10);
    check('download size is small (under 60 MB)', mb > 0 && mb < 60, `${mb} MB`);
    await page.screenshot({ path: path.join(OUT, 'consent.png') });
    if (dlg) await page.click('#consentYes');

    const t0 = Date.now();
    await page.waitForFunction(() => {
      const s = [...document.querySelectorAll('.item .state')];
      return s.length >= 5 && s.every((e) => /done|error|cancelled/.test(e.className));
    }, null, { timeout: 30 * 60 * 1000 });
    const seconds = (Date.now() - t0) / 1000;
    const items = await page.evaluate(() => [...document.querySelectorAll('.item')].map((e) => ({
      name: e.querySelector('.fname').textContent, state: e.querySelector('.state').className,
      err: e.querySelector('.err')?.innerText || '', href: e.querySelector('a.btn')?.href || null,
      dl: e.querySelector('a.btn')?.getAttribute('download') || null })));
    check('batch finished', true, `${seconds.toFixed(0)} s, engine: ${await page.textContent('#engineInfo')}`);
    for (const it of items) {
      const expectError = it.name === 'silent.mp4';
      const ok = expectError ? /error/.test(it.state) && /no sound/i.test(it.err) : /done/.test(it.state);
      check(`file ${it.name}`, ok, it.err || it.dl);
      if (it.href) {
        const b64 = await page.evaluate(async (u) => {
          const a = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = '';
          for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
          return btoa(s);
        }, it.href);
        fs.writeFileSync(path.join(OUT, 'out_' + it.dl), Buffer.from(b64, 'base64'));
      }
    }

    // outputs: right formats, picture kept, duration kept
    const lec = path.join(OUT, 'out_lecture - voice only.mp4');
    if (fs.existsSync(lec)) {
      const info = JSON.parse(probe(lec));
      const codecs = info.streams.map((s) => s.codec_name).join('+');
      check('video keeps H.264 picture + AAC voice', codecs === 'h264+aac' || codecs === 'aac+h264', codecs);
      check('video length kept', Math.abs(parseFloat(info.format.duration) - 20) < 0.3, info.format.duration);
      const q = sisdr(decode(lec), decode(path.join(MEDIA, 'clean.wav')));
      check('voice quality (SI-SDR >= 14 dB, mix starts near -1 dB)', q >= 14, `${q.toFixed(1)} dB`);
    } else check('video output exists', false);
    const mp3 = path.join(OUT, 'out_ക്ലാസ് - voice only.mp3');
    check('Malayalam file name kept', fs.existsSync(mp3));

    // second file: no question, no download
    let bytes = 0;
    page.on('response', (r) => { bytes += +(r.headers()['content-length'] || 0); });
    await page.setInputFiles('#file', [path.join(MEDIA, 'mono22k.wav')]);
    await page.waitForTimeout(1500);
    check('second file: no question asked', !(await page.$('dialog[open]')));
    await page.waitForFunction(() => [...document.querySelectorAll('.item .state')].filter((e) => /done|error/.test(e.className)).length >= 6, null, { timeout: 10 * 60 * 1000 });
    check('second file: no AI download', bytes < 2e6, `${(bytes / 1e6).toFixed(2)} MB`);


    const doneCount = () => page.evaluate(() => [...document.querySelectorAll('.item .state')].filter((e) => /done/.test(e.className)).length);
    const waitIdle = (n, ms = 10 * 60 * 1000) => page.waitForFunction((n) => {
      const s = [...document.querySelectorAll('.item .state')]; return s.length >= n && s.every((e) => /done|error|cancelled/.test(e.className));
    }, n, { timeout: ms });

    // cancel in the middle, then the next file still works
    const nItems = await page.evaluate(() => document.querySelectorAll(".item").length);
    await page.setInputFiles('#file', [path.join(MEDIA, 'lecture.mp4')]);
    await page.waitForFunction(() => /Removing/.test(document.querySelector('.item:last-child .meta')?.innerText || ''), null, { timeout: 120000 });
    await page.click('.item:last-child [data-cancel]');
    await waitIdle(nItems + 1, 120000);
    check('cancel stops a file', /cancelled/.test(await page.evaluate(() => document.querySelector('.item:last-child .state').className)));
    let before = await doneCount();
    await page.setInputFiles('#file', [path.join(MEDIA, 'mono22k.wav')]);
    await waitIdle(nItems + 2);
    check('next file works after cancel', (await doneCount()) === before + 1);

    // a damaged saved AI piece repairs itself
    await page.evaluate(async () => {
      const c = await caches.open('remuz-model-v3');
      const key = (await c.keys()).find((r) => /w-01\.bin\.gz$/.test(r.url));
      await c.put(key, new Response(new Uint8Array(1000)));
    });
    await page.reload(); await page.waitForTimeout(2500);
    let refetched = 0;
    const onReq = (r) => { if (/\/model\/w-01/.test(r.url())) refetched++; };
    page.on('request', onReq);
    await page.setInputFiles('#file', [path.join(MEDIA, 'mono22k.wav')]);
    await waitIdle(1);
    page.off('request', onReq);
    check('damaged saved AI piece is downloaded again and works', (await doneCount()) === 1 && refetched >= 1, `re-downloaded ${refetched}x`);

    // fully offline after first use
    await ctx.setOffline(true);
    await page.reload(); await page.waitForTimeout(2500);
    // (non-English file names must be passed as data: Playwright drops such paths)
    await page.setInputFiles('#file', [{ name: 'ക്ലാസ്.mp3', mimeType: 'audio/mpeg', buffer: fs.readFileSync(path.join(MEDIA, 'ക്ലാസ്.mp3')) }]);
    await waitIdle(1);
    check('works offline after first use', (await doneCount()) === 1, await page.evaluate(() => document.querySelector('.err')?.innerText || ''));
    await ctx.setOffline(false);
    await page.reload(); await page.waitForTimeout(2500);

    // delete is explained while a file is processing
    await page.setInputFiles('#file', [path.join(MEDIA, 'lecture.mp4')]);
    await page.waitForTimeout(1500);
    await page.click('#deleteModel'); await page.waitForTimeout(300);
    check('delete while busy explains why', /Finish or cancel/.test(await page.textContent('#deleted')));
    await page.click('.item:last-child [data-cancel]');
    await waitIdle(1, 180000);

    await page.click('[data-toggle]').catch(() => {});
    await page.screenshot({ path: path.join(OUT, 'desktop.png'), fullPage: true });
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await phone.goto(URL_); await phone.waitForTimeout(2500);
    check('phone: upload box visible without scrolling', await phone.evaluate(() => document.getElementById('drop').getBoundingClientRect().top < 600));
    await phone.screenshot({ path: path.join(OUT, 'phone.png') });

    await page.click('#deleteModel'); await page.waitForTimeout(800);
    check('delete saved AI', /Deleted/.test(await page.textContent('#deleted')));
  } catch (e) {
    check('test run', false, e.message);
  }
  check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ url: URL_, when: new Date().toISOString(), results }, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
