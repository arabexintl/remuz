#!/bin/bash
# Double-click to start Remuz on a Mac.
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:$PATH"
if ! command -v uv >/dev/null 2>&1; then
  echo "Installing the setup helper (uv). This happens only once..."
  curl -LsSf https://astral.sh/uv/install.sh | sh || { echo "Could not install uv."; read -r; exit 1; }
fi
echo "Starting Remuz. The first start downloads about 1 GB and can take several minutes..."
uv run app.py
