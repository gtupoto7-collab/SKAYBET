#!/bin/bash
set -Eeuo pipefail

ROOT="/mnt/c/Users/gtupo/SKAYBET"
cd "$ROOT"

echo "=================================="
echo "       SKAYBET PREMIUM AUDIT"
echo "=================================="

FILES=(
 public/demo/index.html
 public/demo/premium.css
 public/demo/particles.css
 public/demo/particles.js
 public/demo/vip.css
 public/demo/app.js
 public/demo/catalog.json
 public/demo/leaderboard.json
 public/demo/manifest.webmanifest
)

for f in "${FILES[@]}"; do
    test -s "$f" || {
        echo "FAIL: $f"
        exit 1
    }
    echo "[OK] $f"
done

echo
echo "[JSON VALIDATION]"
python3 -m json.tool public/demo/catalog.json >/dev/null
python3 -m json.tool public/demo/leaderboard.json >/dev/null
python3 -m json.tool public/demo/manifest.webmanifest >/dev/null

echo "[OK] JSON"

echo
echo "[JAVASCRIPT VALIDATION]"

node --check public/demo/app.js
node --check public/demo/particles.js

echo "[OK] JAVASCRIPT"

echo
echo "[DEMO SECURITY CHECK]"

grep -q '"realMoneyEnabled": false' public/demo/catalog.json
grep -q 'data.mode !== "DEMO_ONLY"' public/demo/app.js

echo "[OK] DEMO ONLY"

echo
echo "=================================="
echo "SKAYBET PREMIUM: CHECK COMPLETE"
echo "=================================="
echo "URL: /demo/index.html"
