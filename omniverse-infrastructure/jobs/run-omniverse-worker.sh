#!/usr/bin/env bash
set -euo pipefail
# Persistent 24/7 Cloud Worker runner for FINDIT OMNIVERSE
# Automatically restarts if the Node process exits unexpectedly.

while true; do
  echo "[$(date -Iseconds)] Starting FINDIT OMNIVERSE 24/7 Cloud Worker..."
  npx tsx omniverse/workers/omniverseWorker.ts || true
  echo "[$(date -Iseconds)] Worker exited; recovering in 5s..."
  sleep 5
done
