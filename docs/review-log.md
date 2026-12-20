# ReMuz review log

Automatic reviews (twice a day in December 2026, weekly afterwards). Newest last.

## 2026-12-20 (morning, IST)

**Checked**
- Full test suite before changes: 23/23 passed (voice quality 17.6 dB SI-SDR). Desktop and phone screenshots look right.
- Translations (English, Malayalam, Arabic) read through: complete and natural; no changes needed.
- GitHub issues: none open.
- Libraries: onnxruntime-web 1.31.1 and mediabunny 1.66.8 are already the latest on npm.
- Live site: could not be fetched from this run (the review's web access to arabexinternational.com needs approval; the shell is blocked there). Not verified.

**Changed** (sw.js VERSION -> remuz-web-1.3.4; rebased on the "How it works" tiles and compact-layout changes pushed during this run)
- Accessibility: added a hidden live region (`#announce`) so screen-reader users hear "file name: Done" or the error when each file finishes or stops.
- Robustness: if the worker crashes while ReMuz is checking whether the AI is downloaded, the pending check is now answered, so the queue no longer waits forever.

**After changes (final, on top of the latest main):** 23/23 passed (voice quality 17.9 dB, no page errors).

**Ideas for later (not done)**
- "Delete the saved AI" does nothing while a file is processing; it could say why.

## 2026-12-20 (deep review, by request)

**Checked:** all code (worker, engine, DSP, resampler, page logic, service worker, HTML/CSS), plus new browser tests for risky cases.

**Fixed**
- Lower peak memory while the AI is prepared: compressed pieces are unpacked straight into one buffer and every copy is released as soon as it is used (previously about five copies of the model were in memory at once — a crash risk on phones).
- Damaged saved AI: saved pieces are now checksum-verified on every load and silently re-downloaded if damaged; if building the AI fails for any reason other than memory, the saved copy is removed so "Try again" starts clean.
- Graphics-card failure during a file now falls back to the processor automatically and retries the file.
- Back-pressure: the voice waits for the encoder, so audio no longer piles up in memory on long videos.
- Watchdog: if the browser kills the worker (usually out of memory), the page says so after 3 minutes instead of waiting forever (the worker sends a heartbeat every 10 s).
- "Delete the saved AI" now explains why it can't run while a file is processing (all three languages).
- Content-Security-Policy added: only the site's own code can run; nothing loads from other sites.
- AI runtime file now has a checksum in js/config.js; the tests check that size and checksum match the shipped file (protects future library upgrades).
- Older browsers without <dialog> get the "browser too old" notice instead of breaking.
- Service worker: no unhandled background errors when the saved copy wins.

**New tests (30 total):** runtime/config match, model pieces match manifest, cancel mid-file, next file after cancel, damaged saved piece repairs itself, fully offline after first use, delete-while-busy message.

**Result:** 30/30 passed (voice quality 17.9 dB, no page errors under the new security policy).
