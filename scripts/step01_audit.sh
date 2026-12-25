#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="/mnt/c/Users/gtupo/SKAYBET"
STAMP=$(date +%Y%m%d_%H%M%S)

cd "$ROOT" || exit 1

mkdir -p backups reports

echo "=================================="
echo "       SKAYBET SYSTEM AUDIT"
echo "=================================="

echo "[1] SYSTEM"
node --version 2>/dev/null || true
npm --version 2>/dev/null || true
python3 --version 2>/dev/null || true

echo "[2] PROJECT STRUCTURE"
find . -maxdepth 3 -type f \
  ! -path './node_modules/*' \
  ! -path './.git/*' \
  ! -name '.env*' \
  ! -iname '*secret*' \
  ! -iname '*.pem' \
  ! -iname '*.key' \
  | sort > "reports/files_$STAMP.txt"

echo "[3] PACKAGE CONFIGURATION"
if [ -f package.json ]; then
    node -e '
    const p=require("./package.json");
    console.log(JSON.stringify({
      name:p.name,
      version:p.version,
      scripts:p.scripts,
      dependencies:Object.keys(p.dependencies||{}),
      devDependencies:Object.keys(p.devDependencies||{})
    },null,2));
    ' > "reports/package_$STAMP.json"
fi

echo "[4] DATABASE FILES"
find . -maxdepth 4 -type f \
  \( -name '*.sql' -o -name '*.sqlite' -o -name '*.db' \) \
  -not -path './node_modules/*' \
  > "reports/databases_$STAMP.txt"

echo "[5] SOURCE BACKUP"
tar -czf "backups/skaybet_$STAMP.tar.gz" \
  --exclude='./node_modules' \
  --exclude='./.git' \
  --exclude='./backups' \
  --exclude='./.env' \
  --exclude='./.env.*' \
  --exclude='*.pem' \
  --exclude='*.key' \
  .

echo "=================================="
echo "AUDIT COMPLETE"
echo "=================================="
echo "Files: reports/files_$STAMP.txt"
echo "Package: reports/package_$STAMP.json"
echo "Backup: backups/skaybet_$STAMP.tar.gz"
echo
echo "NEXT: STEP 02"
