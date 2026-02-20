#!/bin/bash
# Upload Salamander Grand Piano SFZ+FLAC to Cloudflare R2
# Splits into 250 MiB chunks (wrangler limit: 300 MiB per file)
# Creates a tar.gz archive, splits it, and uploads each part
#
# Usage:
#   bash scripts/upload-salamander-to-r2.sh [local-salamander-dir]
#
# Prerequisites:
#   - wrangler CLI authenticated (npx wrangler login)
#   - Salamander already downloaded locally

set -e

SALAMANDER_DIR="${1:-./soundfonts/SalamanderGrandPiano-SFZ+FLAC-V3+20200602}"
R2_BUCKET="music-composer-assets"
R2_PREFIX="backend-instruments"
CACHE_CONTROL="public, max-age=31536000, immutable"
CHUNK_SIZE="250m"

echo "=== Salamander Grand Piano R2 Uploader ==="
echo ""

# Verify the SFZ file exists locally
SFZ_FILE=$(find "$SALAMANDER_DIR" -maxdepth 1 -name "SalamanderGrandPiano*.sfz" ! -name "*Retuned*" 2>/dev/null | head -1)
if [ -z "$SFZ_FILE" ]; then
    echo "ERROR: No SalamanderGrandPiano SFZ file found in $SALAMANDER_DIR"
    echo ""
    echo "Download Salamander first:"
    echo "  cd apps/backend && bash scripts/download-soundfont.sh ./soundfonts"
    exit 1
fi

echo "Source directory: $SALAMANDER_DIR"
echo "SFZ file found: $SFZ_FILE"
echo ""

# Create temp workspace
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT

# Create tar.gz archive
echo "Creating tar.gz archive..."
ARCHIVE_PATH="$WORK_DIR/SalamanderGrandPiano.tar.gz"
PARENT_DIR=$(dirname "$SALAMANDER_DIR")
DIR_NAME=$(basename "$SALAMANDER_DIR")
tar -czf "$ARCHIVE_PATH" -C "$PARENT_DIR" "$DIR_NAME"

# Get archive size and checksum
ARCHIVE_SIZE=$(stat -f%z "$ARCHIVE_PATH" 2>/dev/null || stat -c%s "$ARCHIVE_PATH" 2>/dev/null)
SHA256=$(shasum -a 256 "$ARCHIVE_PATH" | awk '{print $1}')
echo "Archive size: $ARCHIVE_SIZE bytes ($(echo "scale=1; $ARCHIVE_SIZE / 1048576" | bc)MB)"
echo "SHA256: $SHA256"
echo ""

# Split into chunks
echo "Splitting into ${CHUNK_SIZE} chunks..."
SPLIT_DIR="$WORK_DIR/parts"
mkdir -p "$SPLIT_DIR"
split -b "$CHUNK_SIZE" "$ARCHIVE_PATH" "$SPLIT_DIR/SalamanderGrandPiano.tar.gz.part"

# Count and list parts
PARTS=($(ls "$SPLIT_DIR"/ | sort))
NUM_PARTS=${#PARTS[@]}
echo "Created $NUM_PARTS parts:"
for PART in "${PARTS[@]}"; do
    PART_SIZE=$(stat -f%z "$SPLIT_DIR/$PART" 2>/dev/null || stat -c%s "$SPLIT_DIR/$PART" 2>/dev/null)
    echo "  $PART ($(echo "scale=1; $PART_SIZE / 1048576" | bc)MB)"
done
echo ""

# Upload each part
echo "Uploading to R2..."
PART_NUM=0
for PART in "${PARTS[@]}"; do
    PART_NUM=$((PART_NUM + 1))
    R2_KEY="$R2_PREFIX/$PART"
    echo "  [$PART_NUM/$NUM_PARTS] Uploading $PART..."
    wrangler r2 object put "$R2_BUCKET/$R2_KEY" \
        --file "$SPLIT_DIR/$PART" \
        --remote \
        --cache-control "$CACHE_CONTROL" \
        --content-type "application/octet-stream"
done

echo ""
echo "=== Upload complete ==="
echo ""
echo "Parts uploaded: $NUM_PARTS"
echo "R2 prefix: $R2_PREFIX/"
echo ""
echo "Update apps/backend/instruments.json with:"
echo "  \"sha256\": \"$SHA256\""
echo "  \"sizeBytes\": $ARCHIVE_SIZE"
echo "  \"parts\": $NUM_PARTS"
echo ""
echo "Part names:"
for PART in "${PARTS[@]}"; do
    echo "  $PART"
done
