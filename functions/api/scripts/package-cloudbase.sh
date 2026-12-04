#!/usr/bin/env bash
set -euo pipefail

API_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_ROOT="$(cd "$API_DIR/../.." && pwd)"
OUTPUT_DIR="$PROJECT_ROOT/dist"
OUTPUT_FILE="$OUTPUT_DIR/text-christmas-tree-api.zip"

cd "$API_DIR"

if [[ ! -f package-lock.json ]]; then
  echo "ERROR: functions/api/package-lock.json is missing." >&2
  exit 1
fi

if ! command -v zip >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1; then
  echo "ERROR: zip and unzip are required." >&2
  exit 1
fi

echo "Installing locked production dependencies..."
npm ci --omit=dev

if [[ ! -f scf_bootstrap || ! -d src || ! -d node_modules ]]; then
  echo "ERROR: required deployment files are missing." >&2
  exit 1
fi

mkdir -p "$OUTPUT_DIR"
rm -f "$OUTPUT_FILE"

echo "Creating CloudBase deployment archive..."
zip -qr "$OUTPUT_FILE" \
  package.json \
  package-lock.json \
  scf_bootstrap \
  src \
  node_modules

unzip -tq "$OUTPUT_FILE"
echo
echo "Deployment package created:"
echo "$OUTPUT_FILE"
du -h "$OUTPUT_FILE"
echo
echo "Included: package.json, package-lock.json, scf_bootstrap, src/, node_modules/"
echo "Excluded: tests, README, .env files, repository metadata"
