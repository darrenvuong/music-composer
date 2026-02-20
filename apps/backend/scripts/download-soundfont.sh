#!/bin/bash
# Download backend instruments from R2 using manifest-based system
# Replaces direct download from freepats.zenvoid.org

set -e

SOUNDFONT_DIR="${1:-./soundfonts}"

echo "=== Backend Instrument Downloader ==="
echo ""
echo "Downloads instruments defined in instruments.json from Cloudflare R2."
echo "Only downloads missing or changed instruments (checksum-verified)."
echo ""

# Run the manifest-based downloader
npx tsx scripts/download-instruments.ts --target-dir "$SOUNDFONT_DIR"

echo ""
echo "=== Download complete ==="
echo "Salamander SFZ: $SOUNDFONT_DIR/SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz"
echo ""
echo "Set this environment variable:"
echo "  export SALAMANDER_SFZ_PATH=$SOUNDFONT_DIR/SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz"
