#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-https://skaybet-casino-official.onrender.com}"
FAIL=0

HTML_ROUTES=(
  "/demo/index.html"
  "/demo/vip.html"
)

JSON_ROUTES=(
  "/demo/catalog.json"
  "/demo/leaderboard.json"
  "/demo/manifest.webmanifest"
)

TMP_BODY="$(mktemp)"
trap 'rm -f "$TMP_BODY"' EXIT

echo "Checking SKAYBET /demo/ routes on: $BASE_URL"

for route in "${HTML_ROUTES[@]}"; do
  url="${BASE_URL}${route}"
  code="$(curl -sS -o "$TMP_BODY" -w "%{http_code}" "$url" || echo "000")"
  if [[ "$code" == "200" && -s "$TMP_BODY" ]]; then
    echo "[OK]   $code  $route"
  else
    echo "[FAIL] $code  $route"
    FAIL=1
  fi
done

for route in "${JSON_ROUTES[@]}"; do
  url="${BASE_URL}${route}"
  code="$(curl -sS -o "$TMP_BODY" -w "%{http_code}" "$url" || echo "000")"
  if [[ "$code" == "200" ]] && python3 -m json.tool "$TMP_BODY" >/dev/null 2>&1; then
    echo "[OK]   $code  $route (valid JSON)"
  else
    echo "[FAIL] $code  $route (invalid JSON or HTTP error)"
    FAIL=1
  fi
done

exit "$FAIL"
