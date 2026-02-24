#!/usr/bin/env bash
#
# upload-backend-library-to-r2.sh
#
# Packages a local SFZ library directory into a tar.gz archive, splits if
# >300 MiB, uploads to Cloudflare R2 under backend-instruments/, verifies
# each upload via HTTP, and prints manifest values (sha256, sizeBytes, parts).
#
# Usage:
#   bash scripts/upload-backend-library-to-r2.sh <library-id> <source-dir> [extract-dir-name]
#
# Arguments:
#   library-id      Manifest ID (e.g., "vpo", "vcsl", "freepats"). Must be lowercase + hyphens.
#   source-dir      Local directory containing the library files to package.
#   extract-dir-name  Name of the directory inside the archive (default: library-id).
#                     After extraction, files will be at soundfonts/<extract-dir-name>/.
#
# Examples:
#   bash scripts/upload-backend-library-to-r2.sh hamorg /tmp/HamOrg_Basic hamorg
#   bash scripts/upload-backend-library-to-r2.sh vpo /tmp/VPO-3.2.4 vpo
#
# Prerequisites:
#   - wrangler CLI authenticated (npx wrangler login)
#   - Source directory exists locally
#
# Safety:
#   - R2 keys are validated: must be ASCII, no spaces, no '#', no '?', no '%'
#   - Archive names use only lowercase + hyphens (from library-id)
#   - Each upload is verified via HTTP GET (not just trusting wrangler output)
#   - Files with '#' in names INSIDE the archive are fine — they're extracted
#     locally and read by sfizz from the filesystem, never served via HTTP
#
set -euo pipefail

# --- Configuration ---
R2_BUCKET="music-composer-assets"
R2_PREFIX="backend-instruments"
R2_PUBLIC_URL="https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev"
CACHE_CONTROL="public, max-age=31536000, immutable"
CHUNK_SIZE="250m"       # Split threshold (wrangler limit: 300 MiB)
CHUNK_SIZE_BYTES=$((250 * 1048576))

# --- Argument parsing ---
if [ $# -lt 2 ]; then
  echo "Usage: $0 <library-id> <source-dir> [extract-dir-name]"
  echo ""
  echo "  library-id       e.g., vpo, vcsl, freepats (lowercase + hyphens only)"
  echo "  source-dir       Local directory with library files"
  echo "  extract-dir-name Directory name inside archive (default: library-id)"
  exit 1
fi

LIBRARY_ID="$1"
SOURCE_DIR="$2"
EXTRACT_DIR="${3:-$LIBRARY_ID}"

# --- Validation ---

# Library ID must be lowercase + hyphens only
if ! echo "$LIBRARY_ID" | grep -qE '^[a-z0-9-]+$'; then
  echo "ERROR: library-id must be lowercase letters, digits, and hyphens only."
  echo "  Got: $LIBRARY_ID"
  exit 1
fi

# Source directory must exist
if [ ! -d "$SOURCE_DIR" ]; then
  echo "ERROR: Source directory does not exist: $SOURCE_DIR"
  exit 1
fi

# Validate R2 key safety (no spaces, no #, no ?, no %, no non-ASCII)
validate_r2_key() {
  local key="$1"
  if echo "$key" | grep -qP '[^a-zA-Z0-9._/+-]' 2>/dev/null || \
     echo "$key" | grep -q '[# ?%]'; then
    echo "ERROR: R2 key contains unsafe characters: $key"
    echo "  Keys must be ASCII alphanumeric, hyphens, dots, underscores, slashes, plus only."
    echo "  Specifically NO: spaces, #, ?, %"
    exit 1
  fi
}

# Verify an upload via HTTP GET (not just HEAD — some CDNs cache HEAD differently)
verify_upload() {
  local r2_key="$1"
  local url="${R2_PUBLIC_URL}/${r2_key}"
  local http_code

  # Try up to 3 times with 2-second delays (R2 propagation)
  for attempt in 1 2 3; do
    http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$url")
    if [ "$http_code" = "200" ]; then
      echo "  VERIFIED: ${r2_key} (HTTP 200)"
      return 0
    fi
    if [ "$attempt" -lt 3 ]; then
      echo "  Attempt $attempt: HTTP $http_code, retrying in 2s..."
      sleep 2
    fi
  done

  echo "  FAILED: ${r2_key} (HTTP $http_code after 3 attempts)"
  echo "  URL: $url"
  return 1
}

# --- Start ---
echo "=== Backend SFZ Library Uploader ==="
echo ""
echo "  Library:     $LIBRARY_ID"
echo "  Source:      $SOURCE_DIR"
echo "  Extract dir: $EXTRACT_DIR"
echo ""

# Count files in source
FILE_COUNT=$(find "$SOURCE_DIR" -type f | wc -l | tr -d ' ')
echo "  Files in source: $FILE_COUNT"
echo ""

# =====================================================================
# Pre-packaging validation
# Checks for issues that would cause silent failures after extraction.
# =====================================================================
echo "=== Pre-packaging validation ==="
VALIDATION_ERRORS=0

# 1. CRITICAL: Check for '=' in filenames (SFZ parser cannot handle it)
EQUALS_FILES=$(find "$SOURCE_DIR" -name '*=*' | head -5)
if [ -n "$EQUALS_FILES" ]; then
  echo "  CRITICAL: Files with '=' in name found (breaks SFZ sample= parsing):"
  echo "$EQUALS_FILES" | sed 's/^/    /'
  EQUALS_COUNT=$(find "$SOURCE_DIR" -name '*=*' | wc -l | tr -d ' ')
  echo "    ($EQUALS_COUNT total — rename before packaging)"
  VALIDATION_ERRORS=$((VALIDATION_ERRORS + 1))
fi

# 2. HIGH: Check for case collisions (macOS is case-insensitive)
CASE_COLLISIONS=$(find "$SOURCE_DIR" -type f | sed "s|$SOURCE_DIR/||" | sort -f | uniq -di | head -5)
if [ -n "$CASE_COLLISIONS" ]; then
  echo "  HIGH: Case collisions found (will overwrite on case-insensitive filesystems):"
  echo "$CASE_COLLISIONS" | sed 's/^/    /'
  COLLISION_COUNT=$(find "$SOURCE_DIR" -type f | sed "s|$SOURCE_DIR/||" | sort -f | uniq -di | wc -l | tr -d ' ')
  echo "    ($COLLISION_COUNT total)"
  VALIDATION_ERRORS=$((VALIDATION_ERRORS + 1))
fi

# 3. HIGH: Check for backslashes in SFZ sample= paths
BACKSLASH_SFZ=$(find "$SOURCE_DIR" -name '*.sfz' -exec grep -l 'sample=.*\\' {} \; 2>/dev/null | head -5)
if [ -n "$BACKSLASH_SFZ" ]; then
  echo "  HIGH: SFZ files with backslash in sample= paths (won't resolve on macOS/Linux):"
  echo "$BACKSLASH_SFZ" | sed 's/^/    /'
  echo "    sfizz normalizes backslashes, but fix at source is safer."
  # Not a hard error — sfizz handles it, but worth flagging
fi

# 4. MEDIUM: Check default_path trailing slash
BAD_DEFAULT_PATH=$(find "$SOURCE_DIR" -name '*.sfz' -exec grep -E '^default_path=[^ /]+$' {} \; 2>/dev/null | head -5)
if [ -n "$BAD_DEFAULT_PATH" ]; then
  echo "  MEDIUM: SFZ default_path without trailing slash (sample paths may break):"
  echo "$BAD_DEFAULT_PATH" | sed 's/^/    /'
fi

# 5. INFO: Check for symlinks (will be dereferenced during packaging)
SYMLINK_COUNT=$(find "$SOURCE_DIR" -type l | wc -l | tr -d ' ')
if [ "$SYMLINK_COUNT" -gt 0 ]; then
  echo "  INFO: $SYMLINK_COUNT symlink(s) found — will be dereferenced (copied as real files)."
fi

# 6. INFO: Files with '#' in names (safe inside tar.gz, just noting)
HASH_COUNT=$(find "$SOURCE_DIR" -name '*#*' -type f | wc -l | tr -d ' ')
if [ "$HASH_COUNT" -gt 0 ]; then
  echo "  INFO: $HASH_COUNT files contain '#' in filename."
  echo "        SAFE — inside tar.gz archive, read locally by sfizz (not served via HTTP)."
fi

# 7. INFO: Check for macOS junk files (will be excluded)
JUNK_COUNT=$(find "$SOURCE_DIR" \( -name '.DS_Store' -o -name '._*' -o -name '__MACOSX' \) | wc -l | tr -d ' ')
if [ "$JUNK_COUNT" -gt 0 ]; then
  echo "  INFO: $JUNK_COUNT macOS junk files found — will be excluded from archive."
fi

# Abort on critical/high errors
if [ "$VALIDATION_ERRORS" -gt 0 ]; then
  echo ""
  echo "  ABORTING: $VALIDATION_ERRORS validation error(s) found. Fix before packaging."
  exit 1
fi

echo "  All checks passed."
echo ""

# --- Step 1: Create tar.gz archive ---
WORK_DIR=$(mktemp -d)
trap 'echo "Cleaning up $WORK_DIR..."; rm -rf "$WORK_DIR"' EXIT

ARCHIVE_NAME="${LIBRARY_ID}.tar.gz"
ARCHIVE_PATH="${WORK_DIR}/${ARCHIVE_NAME}"

echo "=== Step 1: Creating archive ==="

# Common tar flags:
#   --dereference: follow symlinks (copy actual files, not links)
#   --exclude: skip macOS junk files
#   COPYFILE_DISABLE=1: prevent macOS from adding ._* resource forks
TAR_EXCLUDE="--exclude=.DS_Store --exclude=._* --exclude=__MACOSX --exclude=.git"

# If source dir basename != extract-dir-name, create a renamed copy so the
# archive extracts to the right directory name
SOURCE_BASENAME=$(basename "$SOURCE_DIR")
if [ "$SOURCE_BASENAME" != "$EXTRACT_DIR" ]; then
  LINK_DIR="${WORK_DIR}/link-parent"
  mkdir -p "$LINK_DIR"
  ln -s "$(cd "$SOURCE_DIR" && pwd)" "${LINK_DIR}/${EXTRACT_DIR}"
  COPYFILE_DISABLE=1 tar --dereference $TAR_EXCLUDE -czf "$ARCHIVE_PATH" -C "$LINK_DIR" "$EXTRACT_DIR"
else
  COPYFILE_DISABLE=1 tar --dereference $TAR_EXCLUDE -czf "$ARCHIVE_PATH" -C "$(dirname "$SOURCE_DIR")" "$EXTRACT_DIR"
fi

ARCHIVE_SIZE=$(stat -f%z "$ARCHIVE_PATH" 2>/dev/null || stat -c%s "$ARCHIVE_PATH" 2>/dev/null)
ARCHIVE_SIZE_MB=$(echo "scale=1; $ARCHIVE_SIZE / 1048576" | bc)
SHA256=$(shasum -a 256 "$ARCHIVE_PATH" | awk '{print $1}')

echo "  Archive: $ARCHIVE_NAME"
echo "  Size:    $ARCHIVE_SIZE bytes (${ARCHIVE_SIZE_MB} MB)"
echo "  SHA256:  $SHA256"
echo ""

# --- Step 2: Split if needed ---
if [ "$ARCHIVE_SIZE" -gt "$((300 * 1048576))" ]; then
  echo "=== Step 2: Splitting (archive > 300 MB) ==="
  SPLIT_DIR="${WORK_DIR}/parts"
  mkdir -p "$SPLIT_DIR"
  split -b "$CHUNK_SIZE" "$ARCHIVE_PATH" "${SPLIT_DIR}/${ARCHIVE_NAME}.part"

  PARTS=($(ls "$SPLIT_DIR"/ | sort))
  NUM_PARTS=${#PARTS[@]}
  echo "  Created $NUM_PARTS parts:"
  for PART in "${PARTS[@]}"; do
    PART_SIZE=$(stat -f%z "${SPLIT_DIR}/${PART}" 2>/dev/null || stat -c%s "${SPLIT_DIR}/${PART}" 2>/dev/null)
    echo "    $PART ($(echo "scale=1; $PART_SIZE / 1048576" | bc) MB)"
  done
else
  echo "=== Step 2: No split needed (${ARCHIVE_SIZE_MB} MB < 300 MB) ==="
  NUM_PARTS=0
fi
echo ""

# --- Step 3: Upload ---
echo "=== Step 3: Uploading to R2 ==="
UPLOAD_FAILURES=0

if [ "$NUM_PARTS" -gt 0 ]; then
  PART_NUM=0
  for PART in "${PARTS[@]}"; do
    PART_NUM=$((PART_NUM + 1))
    R2_KEY="${R2_PREFIX}/${PART}"

    validate_r2_key "$R2_KEY"

    echo "  [$PART_NUM/$NUM_PARTS] Uploading ${PART}..."
    wrangler r2 object put "${R2_BUCKET}/${R2_KEY}" \
      --file "${SPLIT_DIR}/${PART}" \
      --remote \
      --cache-control "$CACHE_CONTROL" \
      --content-type "application/gzip"
  done
else
  R2_KEY="${R2_PREFIX}/${ARCHIVE_NAME}"
  validate_r2_key "$R2_KEY"

  echo "  Uploading ${ARCHIVE_NAME}..."
  wrangler r2 object put "${R2_BUCKET}/${R2_KEY}" \
    --file "$ARCHIVE_PATH" \
    --remote \
    --cache-control "$CACHE_CONTROL" \
    --content-type "application/gzip"
fi
echo ""

# --- Step 4: Verify uploads via HTTP ---
echo "=== Step 4: Verifying uploads ==="

if [ "$NUM_PARTS" -gt 0 ]; then
  for PART in "${PARTS[@]}"; do
    R2_KEY="${R2_PREFIX}/${PART}"
    if ! verify_upload "$R2_KEY"; then
      UPLOAD_FAILURES=$((UPLOAD_FAILURES + 1))
    fi
  done
else
  R2_KEY="${R2_PREFIX}/${ARCHIVE_NAME}"
  if ! verify_upload "$R2_KEY"; then
    UPLOAD_FAILURES=$((UPLOAD_FAILURES + 1))
  fi
fi
echo ""

# --- Step 5: Summary ---
echo "=== Summary ==="
echo ""

if [ "$UPLOAD_FAILURES" -gt 0 ]; then
  echo "  WARNING: $UPLOAD_FAILURES upload(s) failed verification!"
  echo "  Check the R2 dashboard and re-run if needed."
  echo ""
fi

echo "  Update apps/backend/instruments.json for \"$LIBRARY_ID\":"
echo ""
echo "    \"sha256\": \"$SHA256\","
echo "    \"sizeBytes\": $ARCHIVE_SIZE,"
echo "    \"parts\": $NUM_PARTS"
echo ""

if [ "$NUM_PARTS" -gt 0 ]; then
  echo "  Part names on R2:"
  for PART in "${PARTS[@]}"; do
    echo "    ${R2_PREFIX}/${PART}"
  done
  echo ""
fi

echo "  Public URL(s):"
if [ "$NUM_PARTS" -gt 0 ]; then
  for PART in "${PARTS[@]}"; do
    echo "    ${R2_PUBLIC_URL}/${R2_PREFIX}/${PART}"
  done
else
  echo "    ${R2_PUBLIC_URL}/${R2_PREFIX}/${ARCHIVE_NAME}"
fi

# Exit with error if any verification failed
if [ "$UPLOAD_FAILURES" -gt 0 ]; then
  exit 1
fi
