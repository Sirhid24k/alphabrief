#!/usr/bin/env bash
# Runs the chain service on Windows through WSL.
#
# The bittensor SDK has no Windows build, so its Linux packages are installed
# once into .linux-site (from PowerShell or Git Bash, in services/chain):
#
#   uv pip install --python-platform x86_64-manylinux_2_28 --python-version 3.12 \
#     --target .linux-site -r requirements-dev.txt
#
# Then, from the repo root:
#
#   wsl -d Ubuntu -- bash services/chain/dev-wsl.sh          # serves on :8001
#   wsl -d Ubuntu -- bash services/chain/dev-wsl.sh pytest   # runs the tests with the SDK present
set -euo pipefail
cd "$(dirname "$0")"
export PYTHONPATH="$PWD/.linux-site:$PWD" PYTHONDONTWRITEBYTECODE=1

if [ "${1:-}" = "pytest" ]; then
  shift
  exec python3 -m pytest -p no:cacheprovider "$@"
fi

exec python3 -m uvicorn app.main:app --host 127.0.0.1 --port "${1:-8001}" --no-access-log
