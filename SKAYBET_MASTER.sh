#!/bin/bash
set -Eeuo pipefail

ROOT="/mnt/c/Users/gtupo/SKAYBET"

cd "$ROOT"

echo "=================================="
echo "       SKAYBET MASTER CONTROL"
echo "=================================="

echo
echo "[1] HEALTH CHECK"
./scripts/health_check.sh

echo
echo "[2] TESTS"
./scripts/run_tests.sh

echo
echo "[3] BACKUP"
./scripts/backup.sh

echo
echo "[4] GIT STATUS"
git status --short

echo
echo "=================================="
echo "       MASTER CHECK COMPLETE"
echo "=================================="
