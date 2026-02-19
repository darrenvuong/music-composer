#!/bin/bash
# Upload Salamander Grand Piano SFZ+FLAC to Cloudflare R2
# Creates a tar.gz archive and uploads to backend-instruments/ prefix
#
# Usage:
#   bash scripts/upload-salamander-to-r2.sh [local-salamander-dir]
#
# Prerequisites:
#   - wrangler CLI authenticated (npx wrangler login)
#   - Salamander already downloaded locally (via apps/backend/scripts/download-soundfont.sh)

set -e

SALAMANDER_DIR="${1:-./soundfonts/SalamanderGrandPiano}"
R2_BUCKET="music-composer-assets"
R2_KEY="backend-instruments/SalamanderGrandPiano.tar.gz"

echo "=== Salamander Grand Piano R2 Uploader ==="
echo ""

# Verify the SFZ file exists locally
if [ ! -f "$SALAMANDER_DIR/SalamanderGrandPianoV3.sfz" ]; then
    echo "ERROR: SFZ file not found at $SALAMANDER_DIR/SalamanderGrandPianoV3.sfz"
    echo ""
    echo "Download Salamander first:"
    echo "  cd apps/backend && bash scripts/download-soundfont.sh ./soundfonts"
    exit 1
fi

echo "Source directory: $SALAMANDER_DIR"
echo "R2 destination:  $R2_BUCKET/$R2_KEY"
echo ""

# Create temp archive
TMPARCHIVE=$(mktemp /tmp/salamander-upload-XXXXXX.tar.gz)
trap 'rm -f "$TMPARCHIVE"' EXIT

echo "Creating tar.gz archive..."
PARENT_DIR=$(dirname "$SALAMANDER_DIR")
DIR_NAME=$(basename "$SALAMANDER_DIR")
tar -czf "$TMPARCHIVE" -C "$PARENT_DIR" "$DIR_NAME"

# Get archive size
ARCHIVE_SIZE=$(stat -f%z "$TMPARCHIVE" 2>/dev/null || stat -c%s "$TMPARCHIVE" 2>/dev/null)
echo "Archive size: $ARCHIVE_SIZE bytes ($(echo "scale=1; $ARCHIVE_SIZE / 1048576" | bc)MB)"

# Compute SHA256 checksum
SHA256=$(shasum -a 256 "$TMPARCHIVE" | awk '{print $1}')
echo "SHA256: $SHA256"
echo ""

# Upload to R2
echo "Uploading to R2..."
npx wrangler r2 object put "$R2_BUCKET/$R2_KEY" \
    --file "$TMPARCHIVE" \
    --remote \
    --cache-control "public, max-age=31536000, immutable" \
    --content-type "application/gzip"

echo ""
echo "=== Upload complete ==="
echo ""
echo "R2 URL: https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev/$R2_KEY"
echo ""
echo "Update apps/backend/instruments.json with:"
echo "  \"sha256\": \"$SHA256\""
echo "  \"sizeBytes\": $ARCHIVE_SIZE"
