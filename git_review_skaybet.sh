#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "================================"
echo "       SKAYBET GIT REVIEW"
echo "================================"

git diff --cached --check

echo
echo "STAGED FILES:"
git diff --cached --name-only

echo
echo "CHANGE SUMMARY:"
git diff --cached --stat

echo
echo "BRANCH:"
git branch --show-current

echo
echo "REMOTE:"
git remote -v

echo
echo "REVIEW COMPLETE"
echo "Nothing has been pushed."
