#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

EXPECTED="https://github.com/gtupoto7-collab/SKAYBET.git"

if git remote get-url origin >/dev/null 2>&1; then
    CURRENT=$(git remote get-url origin)

    if [[ "$CURRENT" != *"gtupoto7-collab/SKAYBET"* ]]; then
        echo "ERROR: Unexpected origin: $CURRENT"
        exit 1
    fi
else
    git remote add origin "$EXPECTED"
fi

echo "GITHUB REMOTE:"
git remote -v
