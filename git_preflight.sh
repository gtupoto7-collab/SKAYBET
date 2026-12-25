#!/bin/bash
set -Eeuo pipefail

cd /mnt/c/Users/gtupo/SKAYBET

echo "=== SKAYBET PREFLIGHT ==="

git rev-parse --show-toplevel

echo "[1] Sensitive files check"

while IFS= read -r -d '' f; do
    case "$f" in
        .env|.env.*|*/.env|*/.env.*|*.pem|*.key|*.p12|*.pfx|id_rsa|*.sqlite|*.db|*/secrets/*|*/credentials/*)
            echo "BLOCKED: $f"
            exit 1
            ;;
    esac
done < <(git diff --cached --name-only -z)

echo "[2] Whitespace check"
git diff --cached --check

echo "[3] Changes"
git diff --cached --stat

echo "PREFLIGHT OK"
