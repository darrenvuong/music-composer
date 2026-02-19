#!/usr/bin/env bash
#
# mirror-vcsl-to-r2.sh
#
# Downloads VCSL (Versilian Community Sample Library) instrument data from
# smpldsnds.github.io and uploads to Cloudflare R2 under the vcsl/ prefix.
#
# The script mirrors the exact URL structure that smplr's Versilian class
# expects so that swapping the base URL is the only change needed.
#
# smplr's loadAudioBuffer replaces # with %23 before fetch, so R2 keys
# must use %23 for # characters (R2 does NOT URL-decode %23 to #).
#
# Usage: bash scripts/mirror-vcsl-to-r2.sh
#
# Prerequisites: curl, wrangler (authenticated)
#
set -euo pipefail

# --- Configuration ---
SOURCE_BASE="https://smpldsnds.github.io/sgossner-vcsl"
R2_BUCKET="music-composer-assets"
R2_PREFIX="vcsl"
CACHE_CONTROL="public, max-age=31536000, immutable"

# URL-encode path for HTTP requests and R2 keys:
# - spaces -> %20
# - # -> %23 (R2 doesn't decode %23; smplr sends %23)
url_encode_path() {
  echo "$1" | sed 's/ /%20/g; s/#/%23/g'
}

# Instruments used by the app (from VCSL_MAP in instrumentLoader.ts)
INSTRUMENTS=(
  "Membranophones/Struck Membranophones/Timpani 1 - Hit"
  "Idiophones/Struck Idiophones/Xylophone - Hard Mallets"
  "Idiophones/Struck Idiophones/Glockenspiel"
  "Idiophones/Struck Idiophones/Vibraphone - Hard Mallets"
  "Idiophones/Struck Idiophones/Marimba"
  "Idiophones/Struck Idiophones/Tubular Bells 1"
  "Chordophones/Composite Chordophones/Concert Harp"
  "Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato"
  "Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - Sustain"
  "Chordophones/Zithers/Harpsichord, Italian"
  "Aerophones/Edge-blown Aerophones/Pipe Organ - Loud"
)

# --- Setup temp directory ---
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT
echo "Temp directory: $WORK_DIR"

# --- Counters ---
TOTAL_FILES=0
TOTAL_INSTRUMENTS=${#INSTRUMENTS[@]}
CURRENT_INSTRUMENT=0

# --- Step 1: Download and upload sfz_files.json ---
echo ""
echo "=== Downloading sfz_files.json ==="
curl -sf "${SOURCE_BASE}/sfz_files.json" -o "${WORK_DIR}/sfz_files.json"
echo "  Downloaded sfz_files.json"

echo "  Uploading sfz_files.json to R2..."
wrangler r2 object put "${R2_BUCKET}/${R2_PREFIX}/sfz_files.json" \
  --file "${WORK_DIR}/sfz_files.json" \
  --remote \
  --cache-control "${CACHE_CONTROL}" \
  --content-type "application/json"
TOTAL_FILES=$((TOTAL_FILES + 1))
echo "  Uploaded sfz_files.json"

# --- Step 2: Process each instrument ---
for INSTRUMENT in "${INSTRUMENTS[@]}"; do
  CURRENT_INSTRUMENT=$((CURRENT_INSTRUMENT + 1))
  echo ""
  echo "=== [$CURRENT_INSTRUMENT/$TOTAL_INSTRUMENTS] ${INSTRUMENT} ==="

  # URL-encode the instrument path for HTTP and R2
  INSTRUMENT_ENCODED=$(url_encode_path "$INSTRUMENT")

  # --- Download SFZ file ---
  SFZ_URL="${SOURCE_BASE}/${INSTRUMENT_ENCODED}.sfz"
  SFZ_LOCAL="${WORK_DIR}/instrument.sfz"

  echo "  Downloading SFZ: ${INSTRUMENT}.sfz"
  curl -sf "$SFZ_URL" -o "$SFZ_LOCAL"

  # Upload SFZ file to R2
  R2_SFZ_KEY="${R2_PREFIX}/${INSTRUMENT_ENCODED}.sfz"
  echo "  Uploading SFZ to R2: ${R2_SFZ_KEY}"
  wrangler r2 object put "${R2_BUCKET}/${R2_SFZ_KEY}" \
    --file "$SFZ_LOCAL" \
    --remote \
    --cache-control "${CACHE_CONTROL}" \
    --content-type "text/plain"
  TOTAL_FILES=$((TOTAL_FILES + 1))

  # --- Extract sample names from SFZ ---
  # SFZ files have lines like: sample=Glockenspiel/glock_soft_G4_01.wav
  SAMPLES=()
  while IFS= read -r line; do
    SAMPLES+=("$line")
  done < <(sed -n 's/^.*sample=\(.*\)/\1/p' "$SFZ_LOCAL" | sort -u)

  echo "  Found ${#SAMPLES[@]} unique samples"

  # --- Base directory for samples ---
  # smplr uses: instrument path up to last "/" as sample base
  # e.g., "Idiophones/Struck Idiophones/Glockenspiel" -> base = "Idiophones/Struck Idiophones/"
  INSTRUMENT_BASE=$(echo "$INSTRUMENT" | sed 's|/[^/]*$|/|')

  # --- Download and upload each sample ---
  SAMPLE_COUNT=0
  FAIL_COUNT=0
  for SAMPLE_WAV in "${SAMPLES[@]}"; do
    SAMPLE_COUNT=$((SAMPLE_COUNT + 1))

    # Replace .wav with .ogg (smplr loads OGG in browser)
    SAMPLE_OGG="${SAMPLE_WAV%.wav}.ogg"

    # Full sample path relative to VCSL root
    SAMPLE_PATH="${INSTRUMENT_BASE}${SAMPLE_OGG}"

    # URL-encode spaces and # for both download URL and R2 key
    SAMPLE_PATH_ENCODED=$(url_encode_path "$SAMPLE_PATH")

    # Download sample from GitHub Pages
    SAMPLE_URL="${SOURCE_BASE}/${SAMPLE_PATH_ENCODED}"
    SAMPLE_LOCAL="${WORK_DIR}/sample.ogg"

    if ! curl -sf "$SAMPLE_URL" -o "$SAMPLE_LOCAL" 2>/dev/null; then
      echo "  WARNING: Failed to download: ${SAMPLE_PATH}"
      FAIL_COUNT=$((FAIL_COUNT + 1))
      continue
    fi

    # Upload to R2 (key uses %20 for spaces, %23 for #)
    R2_SAMPLE_KEY="${R2_PREFIX}/${SAMPLE_PATH_ENCODED}"
    wrangler r2 object put "${R2_BUCKET}/${R2_SAMPLE_KEY}" \
      --file "$SAMPLE_LOCAL" \
      --remote \
      --cache-control "${CACHE_CONTROL}" \
      --content-type "audio/ogg" \
      > /dev/null 2>&1
    TOTAL_FILES=$((TOTAL_FILES + 1))

    # Progress every 20 samples
    if (( SAMPLE_COUNT % 20 == 0 )); then
      echo "  Uploaded ${SAMPLE_COUNT}/${#SAMPLES[@]} samples..."
    fi
  done

  echo "  Done: ${SAMPLE_COUNT} samples processed for ${INSTRUMENT}"
  if (( FAIL_COUNT > 0 )); then
    echo "  WARNING: ${FAIL_COUNT} samples failed to download"
  fi
done

echo ""
echo "=== VCSL Mirror Complete ==="
echo "Total files uploaded: ${TOTAL_FILES}"
echo "Instruments processed: ${TOTAL_INSTRUMENTS}"
