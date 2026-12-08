#!/bin/bash
# Run on the Hostinger account from a clone of this repo (SSH remote, deploy key).
# Copies https://raihanahmed.dev into the repo and pushes the snapshot.
# Never touches the raihanahmed.dev website folder.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== $(date -u) start in $(pwd)"
python3 -V; which wget
python3 -I .github/scripts/mirror.py
git add -A
git -c user.name="site-mirror" -c user.email="mirror@users.noreply.github.com" \
  commit -qm "Snapshot of raihanahmed.dev ($(date -u +%Y-%m-%dT%H:%MZ))" || echo "no changes"
git push origin HEAD:main
echo "== $(date -u) pushed $(git rev-parse --short HEAD)"
