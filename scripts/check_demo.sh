#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "================================"
echo "      SKAYBET DEMO TEST"
echo "================================"

FILES=(
  public/demo/index.html
  public/demo/style.css
  public/demo/app.js
  public/demo/catalog.json
)

for file in "${FILES[@]}"; do
  if [ -s "$file" ]; then
    echo "[OK] $file"
  else
    echo "[FAIL] $file"
    exit 1
  fi
done

python3 -m json.tool public/demo/catalog.json >/dev/null

echo "[OK] JSON VALID"

grep -q "DEMO_ONLY" public/demo/catalog.json
grep -q "getRandomValues" public/demo/app.js
grep -q "realMoneyEnabled" public/demo/catalog.json

echo "[OK] DEMO CONFIGURATION"

echo
echo "SKAYBET DEMO ENGINE READY"
