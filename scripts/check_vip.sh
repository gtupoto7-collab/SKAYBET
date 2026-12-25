#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

for f in public/demo/vip.html public/demo/vip.css public/demo/vip.js; do
  if [ ! -s "$f" ]; then
    echo "[FAIL] $f"
    exit 1
  fi
  echo "[OK] $f"
done

node --check public/demo/vip.js
echo "[OK] JS SYNTAX"
