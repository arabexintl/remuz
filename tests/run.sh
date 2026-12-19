#!/usr/bin/env bash
# Runs the full ReMuz Web check: builds test media, serves this repository
# locally, and tests it in headless Chromium.   bash tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
pip install -q --break-system-packages piper-tts numpy soundfile >/dev/null 2>&1 || pip install -q piper-tts numpy soundfile
python3 tests/make_media.py
PORT=${PORT:-8770}
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 1
NODE_PATH="$(npm root -g)" node tests/e2e.cjs "http://localhost:$PORT/"
