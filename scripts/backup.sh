#!/bin/bash
set -Eeuo pipefail

ROOT="/mnt/c/Users/gtupo/SKAYBET"

cd "$ROOT"

mkdir -p backups

STAMP=$(date +%Y%m%d_%H%M%S)

tar -czf "backups/skaybet_$STAMP.tar.gz" \
    --exclude=node_modules \
    --exclude=.git \
    --exclude=backups \
    --exclude=.env \
    --exclude=.env.local \
    --exclude='*.pem' \
    --exclude='*.key' \
    .

echo "BACKUP COMPLETE"
ls -lh "backups/skaybet_$STAMP.tar.gz"
