#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "===== SKAYBET HEALTH CHECK ====="

node --version
npm --version

if [ -f package.json ]; then
    echo "PACKAGE: OK"
    npm ls --depth=0 || true
else
    echo "PACKAGE.JSON MISSING"
fi

for f in src server.js app.js; do
    if [ -e "$f" ]; then
        echo "FOUND: $f"
    fi
done

echo "HEALTH CHECK COMPLETE"
