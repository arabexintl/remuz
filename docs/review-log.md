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
