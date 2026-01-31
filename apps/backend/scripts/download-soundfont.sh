#!/bin/bash
# Download Salamander Grand Piano SFZ soundfont (best quality)
# 707MB - 48kHz 24bit samples with 16 velocity layers

set -e

SOUNDFONT_DIR="${1:-./soundfonts}"
SALAMANDER_URL="https://freepats.zenvoid.org/Piano/SalamanderGrandPiano/SalamanderGrandPianoV3+20161209_48khz24bit.tar.xz"
SALAMANDER_DIR="$SOUNDFONT_DIR/SalamanderGrandPiano"

echo "=== Salamander Grand Piano Soundfont Downloader ==="
echo ""
echo "This will download the highest quality Salamander Grand Piano:"
echo "  - Format: SFZ + FLAC samples"
echo "  - Quality: 48kHz 24bit"
echo "  - Velocity layers: 16"
echo "  - Size: ~707MB compressed"
echo ""

# Create directory
mkdir -p "$SOUNDFONT_DIR"

# Check if already downloaded
if [ -f "$SALAMANDER_DIR/SalamanderGrandPianoV3.sfz" ]; then
    echo "Salamander Grand Piano already downloaded at $SALAMANDER_DIR"
    echo "Delete the directory and run again to re-download."
    exit 0
fi

echo "Downloading Salamander Grand Piano..."
echo "URL: $SALAMANDER_URL"
echo ""

# Download
cd "$SOUNDFONT_DIR"
curl -L -o salamander.tar.xz "$SALAMANDER_URL"

echo ""
echo "Extracting..."
tar -xf salamander.tar.xz
rm salamander.tar.xz

# Rename directory to standard name
mv SalamanderGrandPianoV3+20161209_48khz24bit SalamanderGrandPiano 2>/dev/null || true

echo ""
echo "=== Download complete ==="
echo "SFZ file: $SALAMANDER_DIR/SalamanderGrandPianoV3.sfz"
echo ""
echo "Set this environment variable:"
echo "  export SALAMANDER_SFZ_PATH=$SALAMANDER_DIR/SalamanderGrandPianoV3.sfz"
