#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "usage: $0 path/to/NotoColorEmoji.ttf" >&2
  exit 1
fi

cd "$(dirname "$0")"

pyftsubset "$(realpath "$1")" \
  --unicodes="U+1F1F0,U+1F1F7" \
  --flavor=woff2 \
  --output-file=emoji.woff2
