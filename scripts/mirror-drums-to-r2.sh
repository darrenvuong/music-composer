#!/usr/bin/env bash
#
# mirror-drums-to-r2.sh
#
# Downloads TR-808 drum machine samples from smpldsnds.github.io and uploads
# to Cloudflare R2 under the drum-machines/ prefix.
#
# smplr's DrumMachine loads dm.json, then constructs sample URLs as:
#   baseUrl = url.replace("/dm.json", "")
#   sampleUrl = baseUrl + "/" + sampleName + "." + format
#
# So R2 must serve dm.json and samples at the same path level.
#
# Usage: bash scripts/mirror-drums-to-r2.sh
#
# Prerequisites: curl, wrangler (authenticated), python3 (for JSON parsing)
#
set -euo pipefail

# --- Configuration ---
SOURCE_BASE="https://smpldsnds.github.io/drum-machines/TR-808"
R2_BUCKET="music-composer-assets"
R2_PREFIX="drum-machines/TR-808"
CACHE_CONTROL="public, max-age=31536000, immutable"

# --- Setup temp directory ---
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT
echo "Temp directory: $WORK_DIR"

# --- Counters ---
TOTAL_FILES=0

# --- Step 1: Download dm.json ---
echo ""
echo "=== Downloading dm.json ==="
curl -sf "${SOURCE_BASE}/dm.json" -o "${WORK_DIR}/dm.json"
echo "  Downloaded dm.json"

# Upload dm.json to R2
echo "  Uploading dm.json to R2..."
wrangler r2 object put "${R2_BUCKET}/${R2_PREFIX}/dm.json" \
  --file "${WORK_DIR}/dm.json" \
  --remote \
  --cache-control "${CACHE_CONTROL}" \
  --content-type "application/json"
TOTAL_FILES=$((TOTAL_FILES + 1))
echo "  Uploaded dm.json"

# --- Step 2: Extract sample names from dm.json ---
# dm.json has "samples": ["clap/cp", "kick/bd0000", ...] and "formats": ["ogg", "m4a"]
SAMPLES=()
while IFS= read -r line; do
  SAMPLES+=("$line")
done < <(python3 -c "
import json
with open('${WORK_DIR}/dm.json') as f:
    data = json.load(f)
for s in data['samples']:
    print(s)
")

FORMATS=()
while IFS= read -r line; do
  FORMATS+=("$line")
done < <(python3 -c "
import json
with open('${WORK_DIR}/dm.json') as f:
    data = json.load(f)
for fmt in data['formats']:
    print(fmt)
")

TOTAL_SAMPLES=${#SAMPLES[@]}
TOTAL_FORMATS=${#FORMATS[@]}
echo ""
echo "=== Found ${TOTAL_SAMPLES} samples in ${TOTAL_FORMATS} formats ==="

# --- Step 3: Download and upload each sample in each format ---
SAMPLE_COUNT=0
FAIL_COUNT=0

for SAMPLE in "${SAMPLES[@]}"; do
  SAMPLE_COUNT=$((SAMPLE_COUNT + 1))

  for FORMAT in "${FORMATS[@]}"; do
    FILENAME="${SAMPLE}.${FORMAT}"
    SAMPLE_URL="${SOURCE_BASE}/${FILENAME}"
    SAMPLE_LOCAL="${WORK_DIR}/sample.${FORMAT}"

    # Determine content type
    case "$FORMAT" in
      ogg) CONTENT_TYPE="audio/ogg" ;;
      m4a) CONTENT_TYPE="audio/mp4" ;;
      *)   CONTENT_TYPE="application/octet-stream" ;;
    esac

    # Download
    if ! curl -sf "$SAMPLE_URL" -o "$SAMPLE_LOCAL" 2>/dev/null; then
      echo "  WARNING: Failed to download: ${FILENAME}"
      FAIL_COUNT=$((FAIL_COUNT + 1))
      continue
    fi

    # Upload to R2
    R2_KEY="${R2_PREFIX}/${FILENAME}"
    wrangler r2 object put "${R2_BUCKET}/${R2_KEY}" \
      --file "$SAMPLE_LOCAL" \
      --remote \
      --cache-control "${CACHE_CONTROL}" \
      --content-type "${CONTENT_TYPE}" \
      > /dev/null 2>&1
    TOTAL_FILES=$((TOTAL_FILES + 1))
  done

  # Progress every 20 samples
  if (( SAMPLE_COUNT % 20 == 0 )); then
    echo "  Uploaded ${SAMPLE_COUNT}/${TOTAL_SAMPLES} samples (x${TOTAL_FORMATS} formats)..."
  fi
done

echo ""
echo "=== TR-808 Mirror Complete ==="
echo "Total files uploaded: ${TOTAL_FILES} (${TOTAL_SAMPLES} samples x ${TOTAL_FORMATS} formats + dm.json)"
echo "Failed downloads: ${FAIL_COUNT}"
