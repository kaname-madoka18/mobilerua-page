#!/usr/bin/env bash
set -euo pipefail

MEDIA_TAG="${MEDIA_TAG:-traces-media-20261208}"
DEST_DIR="${1:-_site/traces}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECKSUM_FILE="$ROOT_DIR/scripts/traces-media.sha256"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY must be set}"
: "${GH_TOKEN:?GH_TOKEN must be set}"

mkdir -p "$DEST_DIR"

gh api "repos/$GITHUB_REPOSITORY/releases/tags/$MEDIA_TAG" \
  --jq '.assets[] | [.id, .name] | @tsv' > "$WORK_DIR/assets.tsv"

awk '{sub(/^\*/, "", $2); print $2}' "$CHECKSUM_FILE" > "$WORK_DIR/expected.txt"

while IFS= read -r archive_name; do
  asset_id="$(awk -v name="$archive_name" '$2 == name { print $1; exit }' "$WORK_DIR/assets.tsv")"
  if [[ -z "$asset_id" ]]; then
    echo "Missing release asset in $MEDIA_TAG: $archive_name" >&2
    exit 1
  fi
  echo "Downloading $archive_name (asset_id=$asset_id)..."
  curl --fail --location --retry 8 --retry-all-errors --retry-delay 2 \
    --retry-max-time 300 \
    -H "Authorization: Bearer $GH_TOKEN" \
    -H 'Accept: application/octet-stream' \
    -o "$WORK_DIR/$archive_name" \
    "https://api.github.com/repos/$GITHUB_REPOSITORY/releases/assets/$asset_id"
done < "$WORK_DIR/expected.txt"

(cd "$WORK_DIR" && sha256sum -c "$CHECKSUM_FILE")

while IFS= read -r archive_name; do
  echo "Extracting $archive_name -> $DEST_DIR"
  tar -xf "$WORK_DIR/$archive_name" -C "$DEST_DIR"
done < "$WORK_DIR/expected.txt"

test -f "$DEST_DIR/behavior1k/videos/t00.mp4"
test -f "$DEST_DIR/robotagentbench/videos/ep001.mp4"
echo "Restored trace media verified in $DEST_DIR"
