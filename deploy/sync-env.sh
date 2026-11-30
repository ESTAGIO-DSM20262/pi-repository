#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

ALLOWED_KEYS='^(R2_ACCOUNT_ID|R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY|R2_BUCKET|R2_PUBLIC_URL)$'
SAFE_VALUE='^[A-Za-z0-9._:/-]+$'

if [[ ! -f .env ]]; then
  echo ".env not found in $(pwd)" >&2
  exit 1
fi

tmp="$(mktemp .env.sync.XXXXXX)"
trap 'rm -f "$tmp" "$tmp.next"' EXIT
cp .env "$tmp"
if [[ -s "$tmp" && -n "$(tail -c1 "$tmp")" ]]; then
  echo >> "$tmp"
fi

updated=0
skipped=0
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "$line" ]] && continue
  key="${line%%=*}"
  value="${line#*=}"
  if [[ ! "$key" =~ $ALLOWED_KEYS ]]; then
    echo "Refusing to write unknown key: $key" >&2
    exit 1
  fi
  if [[ -z "$value" ]]; then
    skipped=$((skipped + 1))
    continue
  fi
  if [[ ! "$value" =~ $SAFE_VALUE ]]; then
    echo "Invalid characters in value for $key" >&2
    exit 1
  fi
  if grep -qE "^${key}=" "$tmp"; then
    awk -v key="$key" -v value="$value" \
      'index($0, key "=") == 1 { print key "=" value; next } { print }' "$tmp" > "$tmp.next"
    mv "$tmp.next" "$tmp"
  else
    printf '%s=%s\n' "$key" "$value" >> "$tmp"
  fi
  updated=$((updated + 1))
done

chmod 600 "$tmp"
mv "$tmp" .env
trap - EXIT

echo "==> Synced $updated setting(s) into .env ($skipped empty, kept as they were)"
