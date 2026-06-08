#!/usr/bin/env bash
set -euo pipefail

# Lightweight source checker. It does not validate truth; it only checks whether URLs are reachable.
# Usage:
#   bash scripts/source_probe.sh urls.txt

if [[ $# -lt 1 ]]; then
  echo "usage: $0 <urls.txt>" >&2
  exit 2
fi

file="$1"
if [[ ! -f "$file" ]]; then
  echo "missing file: $file" >&2
  exit 2
fi

while IFS= read -r url; do
  [[ -z "$url" || "$url" =~ ^# ]] && continue
  code=$(curl -L -s -o /dev/null -w "%{http_code}" --max-time 15 "$url" || true)
  printf '%s\t%s\n' "$code" "$url"
done < "$file"
