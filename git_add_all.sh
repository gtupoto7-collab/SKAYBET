#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "=== SKAYBET FULL GIT ADD ==="

git add -A

echo
echo "=== CHECKING CHANGES ==="

git diff --cached --check

echo
echo "=== STAGED FILES ==="

git status --short

echo
echo "=== SUMMARY ==="

git diff --cached --stat

echo
echo "SKAYBET: ALL SAFE, NON-IGNORED CHANGES ADDED."
echo "READY FOR COMMIT."
