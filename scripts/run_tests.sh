#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "===== SKAYBET TEST RUNNER ====="

if [ ! -f package.json ]; then
    echo "package.json missing"
    exit 1
fi

if [ ! -d node_modules ]; then
    npm install
fi

npm run test --if-present

echo "TEST RUN COMPLETE"
