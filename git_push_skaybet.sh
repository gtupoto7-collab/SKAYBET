#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

./git_remote_skaybet.sh

if [ -n "$(git status --porcelain)" ]; then
    echo "ERROR: Uncommitted changes exist."
    exit 1
fi

BRANCH=$(git branch --show-current)

if [ -z "$BRANCH" ]; then
    echo "ERROR: Detached HEAD."
    exit 1
fi

echo "Pushing branch: $BRANCH"

git push -u origin "$BRANCH"

echo "GITHUB PUSH COMPLETE"
