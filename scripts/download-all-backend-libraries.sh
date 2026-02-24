#!/usr/bin/env bash
#
# download-all-backend-libraries.sh
#
# Downloads all SFZ source libraries, trims to needed instruments, and uploads
# to Cloudflare R2 via upload-backend-library-to-r2.sh.
#
# Features:
#   - Retry logic (3 attempts per download)
#   - Resumable: skips already-completed libraries (checks status file)
#   - Tracks success/failure per library
#   - Can re-run to retry failed libraries
#
# Usage:
#   bash scripts/download-all-backend-libraries.sh [--library <id>] [--force]
#
# Flags:
#   --library <id>   Process only this library (skip others)
#   --force          Re-process even if already completed
#   --download-only  Download and validate, but don't upload to R2
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WORK_DIR="/tmp/claude/backend-instruments"
STATUS_FILE="${WORK_DIR}/status.json"
MAX_RETRIES=3

# Parse arguments
TARGET_LIBRARY=""
FORCE=false
DOWNLOAD_ONLY=false
while [ $# -gt 0 ]; do
  case "$1" in
    --library) TARGET_LIBRARY="$2"; shift 2 ;;
    --force) FORCE=true; shift ;;
    --download-only) DOWNLOAD_ONLY=true; shift ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

mkdir -p "$WORK_DIR"

# --- Status tracking ---
init_status() {
  if [ ! -f "$STATUS_FILE" ]; then
    echo '{}' > "$STATUS_FILE"
  fi
}

get_status() {
  local lib="$1"
  python3 -c "
import json
with open('$STATUS_FILE') as f: data = json.load(f)
print(data.get('$lib', {}).get('status', 'pending'))
" 2>/dev/null || echo "pending"
}

set_status() {
  local lib="$1"
  local status="$2"
  local detail="${3:-}"
  python3 -c "
import json
with open('$STATUS_FILE') as f: data = json.load(f)
data['$lib'] = {'status': '$status', 'detail': '$detail'}
with open('$STATUS_FILE', 'w') as f: json.dump(data, f, indent=2)
"
}

# --- Download with retry ---
download_with_retry() {
  local url="$1"
  local dest="$2"
  local desc="${3:-file}"

  for attempt in $(seq 1 $MAX_RETRIES); do
    echo "  Downloading $desc (attempt $attempt/$MAX_RETRIES)..."
    if curl -L --fail --retry 2 --retry-delay 5 --connect-timeout 30 --max-time 600 \
         -o "$dest" "$url" 2>&1; then
      if [ -s "$dest" ]; then
        echo "  Downloaded: $(du -h "$dest" | cut -f1)"
        return 0
      else
        echo "  WARNING: Downloaded file is empty"
      fi
    else
      echo "  WARNING: Download failed (attempt $attempt)"
    fi

    if [ "$attempt" -lt "$MAX_RETRIES" ]; then
      echo "  Retrying in 5 seconds..."
      sleep 5
    fi
  done

  echo "  ERROR: Download failed after $MAX_RETRIES attempts: $url"
  return 1
}

# --- Git clone with retry ---
git_clone_with_retry() {
  local repo="$1"
  local dest="$2"
  local desc="${3:-repo}"
  local shallow="${4:-true}"

  for attempt in $(seq 1 $MAX_RETRIES); do
    echo "  Cloning $desc (attempt $attempt/$MAX_RETRIES)..."
    rm -rf "$dest"

    local clone_args="--single-branch"
    if [ "$shallow" = "true" ]; then
      clone_args="$clone_args --depth 1"
    fi

    if git clone $clone_args "$repo" "$dest" 2>&1; then
      local file_count=$(find "$dest" -type f | wc -l | tr -d ' ')
      echo "  Cloned: $file_count files"
      return 0
    else
      echo "  WARNING: Clone failed (attempt $attempt)"
    fi

    if [ "$attempt" -lt "$MAX_RETRIES" ]; then
      echo "  Retrying in 5 seconds..."
      sleep 5
    fi
  done

  echo "  ERROR: Clone failed after $MAX_RETRIES attempts: $repo"
  return 1
}

# --- Upload wrapper ---
upload_library() {
  local lib_id="$1"
  local source_dir="$2"
  local extract_dir="${3:-$lib_id}"

  if [ "$DOWNLOAD_ONLY" = "true" ]; then
    echo "  [download-only] Skipping upload for $lib_id"
    echo "  Source ready at: $source_dir"
    return 0
  fi

  bash "$SCRIPT_DIR/upload-backend-library-to-r2.sh" "$lib_id" "$source_dir" "$extract_dir"
}

# --- Library: HamOrg Basic (~6 MB) ---
download_hamorg() {
  local lib_dir="$WORK_DIR/hamorg"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: HamOrg Basic (tonewheel organ, ~6 MB)"
  echo "================================================================"

  rm -rf "$lib_dir"
  mkdir -p "$lib_dir"

  # HamOrg is on musical-artifacts.com as a zip
  # Note: HamOrg_Basic (artifact 466) was removed; HamOrg_Lite (artifact 410) is available
  local zip_path="$WORK_DIR/hamorg.zip"
  if ! download_with_retry \
    "https://musical-artifacts.com/artifacts/410/HamOrg_Lite.zip" \
    "$zip_path" \
    "HamOrg Lite"; then
    return 1
  fi

  echo "  Extracting..."
  unzip -q -o "$zip_path" -d "$lib_dir" || return 1
  rm -f "$zip_path"

  # Find the actual directory
  local inner_dir=$(find "$lib_dir" -maxdepth 1 -type d ! -name "$(basename "$lib_dir")" | head -1)
  if [ -z "$inner_dir" ]; then
    inner_dir="$lib_dir"
  fi

  # Verify we have SFZ files
  local sfz_count=$(find "$inner_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found after extraction"
    return 1
  fi

  echo "  Contents: $sfz_count SFZ files"
  find "$inner_dir" -name '*.sfz' | head -5

  upload_library "hamorg" "$inner_dir" "hamorg"
}

# --- Library: jSteelDrum (~44 MB) ---
download_jsteeldrum() {
  local lib_dir="$WORK_DIR/jsteeldrum-src"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: jSteelDrum1 (steel drum, ~44 MB)"
  echo "================================================================"

  if ! git_clone_with_retry \
    "https://github.com/sfzinstruments/jlearman.SteelDrum.git" \
    "$lib_dir" \
    "jSteelDrum"; then
    return 1
  fi

  rm -rf "$lib_dir/.git"

  local sfz_count=$(find "$lib_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found"
    return 1
  fi
  echo "  Contents: $sfz_count SFZ files"
  find "$lib_dir" -name '*.sfz' | head -5

  upload_library "jsteeldrum" "$lib_dir" "jsteeldrum"
}

# --- Library: MTG SoloSax (~200 MB) ---
download_mtg_solosax() {
  local lib_dir="$WORK_DIR/mtg-solosax-src"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: MTG SoloSax (soprano sax, ~200 MB)"
  echo "================================================================"

  if ! git_clone_with_retry \
    "https://github.com/sfzinstruments/MTG.SoloSax.git" \
    "$lib_dir" \
    "MTG SoloSax"; then
    return 1
  fi

  rm -rf "$lib_dir/.git"

  local sfz_count=$(find "$lib_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found"
    return 1
  fi
  echo "  Contents: $sfz_count SFZ files"
  find "$lib_dir" -name '*.sfz' | head -10

  upload_library "mtg-solosax" "$lib_dir" "mtg-solosax"
}

# --- Library: Discord SFZ GM Bank (~500 MB) ---
download_discord_gm() {
  local lib_dir="$WORK_DIR/discord-gm-src"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: Discord SFZ GM Bank (60 baseline instruments, ~500 MB)"
  echo "================================================================"

  if ! git_clone_with_retry \
    "https://github.com/sfzinstruments/Discord-SFZ-GM-Bank.git" \
    "$lib_dir" \
    "Discord GM Bank"; then
    return 1
  fi

  rm -rf "$lib_dir/.git"

  local sfz_count=$(find "$lib_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found"
    return 1
  fi
  echo "  SFZ files found: $sfz_count"

  upload_library "discord-gm" "$lib_dir" "discord-gm"
}

# --- Library: VCSL (~500 MB WAV originals) ---
download_vcsl() {
  local lib_dir="$WORK_DIR/vcsl-src"
  local trimmed_dir="$WORK_DIR/vcsl"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: VCSL (11 percussion/keyboard instruments, ~500 MB)"
  echo "================================================================"

  # VCSL has two branches: master (WAV samples) and sfz (SFZ patches).
  # We need BOTH: WAV samples from master + SFZ files from sfz branch.
  # Clone master first (has the WAV samples), then merge sfz branch SFZ files.

  # Step 1: Clone with all branches (not --single-branch)
  echo "  Cloning VCSL (all branches)..."
  rm -rf "$lib_dir"
  for attempt in $(seq 1 $MAX_RETRIES); do
    echo "  Clone attempt $attempt/$MAX_RETRIES..."
    if git clone --no-single-branch "https://github.com/sgossner/VCSL.git" "$lib_dir" 2>&1; then
      echo "  Clone succeeded"
      break
    fi
    if [ "$attempt" -eq "$MAX_RETRIES" ]; then
      echo "  ERROR: VCSL clone failed after $MAX_RETRIES attempts"
      return 1
    fi
    echo "  Retrying in 5 seconds..."
    sleep 5
  done

  # Step 2: Check out sfz branch to get SFZ files
  echo "  Checking out sfz branch for SFZ patches..."
  if ! (cd "$lib_dir" && git checkout sfz 2>&1); then
    echo "  ERROR: Failed to checkout sfz branch"
    return 1
  fi

  # Verify SFZ files exist on this branch
  local sfz_count_check=$(find "$lib_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count_check" -eq 0 ]; then
    echo "  ERROR: No SFZ files found on sfz branch"
    return 1
  fi
  echo "  Found $sfz_count_check SFZ files on sfz branch"

  rm -rf "$lib_dir/.git"

  # Trim to just the 11 instruments we use
  echo "  Trimming to 11 needed instruments..."
  rm -rf "$trimmed_dir"
  mkdir -p "$trimmed_dir"

  # These paths match VCSL_MAP in instrumentLoader.ts
  local instruments=(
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

  local found=0
  for instrument in "${instruments[@]}"; do
    local sfz_path="$lib_dir/${instrument}.sfz"
    local sample_dir="$lib_dir/$(dirname "$instrument")"

    if [ -f "$sfz_path" ]; then
      # Copy SFZ file
      local dest_dir="$trimmed_dir/$(dirname "$instrument")"
      mkdir -p "$dest_dir"
      cp "$sfz_path" "$dest_dir/"

      # Parse SFZ to find sample references and copy them
      local sfz_dir=$(dirname "$sfz_path")
      while IFS= read -r sample; do
        local sample_src="$sfz_dir/$sample"
        if [ -f "$sample_src" ]; then
          local sample_dest="$dest_dir/$sample"
          mkdir -p "$(dirname "$sample_dest")"
          cp "$sample_src" "$sample_dest"
        else
          echo "    WARNING: Sample not found: $sample_src"
        fi
      done < <(grep -o 'sample=[^ ]*' "$sfz_path" | sed 's/sample=//' | sort -u)

      found=$((found + 1))
      echo "    Found: $(basename "$instrument")"
    else
      echo "    MISSING: $instrument"
    fi
  done

  echo "  Found $found/11 instruments"

  if [ "$found" -eq 0 ]; then
    echo "  ERROR: No VCSL instruments found"
    rm -rf "$lib_dir"
    return 1
  fi

  # Clean up full clone
  rm -rf "$lib_dir"

  upload_library "vcsl" "$trimmed_dir" "vcsl"
}

# --- Library: FreePats (~300 MB across multiple repos) ---
download_freepats() {
  local lib_dir="$WORK_DIR/freepats"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: FreePats (28 instruments from multiple repos, ~300 MB)"
  echo "================================================================"

  rm -rf "$lib_dir"
  mkdir -p "$lib_dir"

  # FreePats instruments are in separate GitHub repos under github.com/freepats
  # Repo names verified against https://github.com/orgs/freepats/repositories
  local repos=(
    # GM 3: Honky-tonk piano (old-piano-FB is closest match)
    "freepats/old-piano-FB:honky-tonk-piano"
    # GM 4: Electric piano 1 (FM Piano)
    "freepats/fm-piano1:fm-piano1"
    # GM 5: Electric piano 2 (FM Piano 2)
    "freepats/fm-piano2:fm-piano2"
    # GM 21,23: Accordion
    "freepats/button-accordion-HN:accordion"
    # GM 24: Acoustic guitar nylon
    "freepats/spanish-classical-guitar:acoustic-guitar-nylon"
    # GM 26: Electric guitar jazz
    "freepats/e-guitar-FSBS-jazz:e-guitar-jazz"
    # GM 27: Electric guitar clean
    "freepats/e-guitar-FSBS-clean:e-guitar-clean"
    # GM 29: Electric guitar distortion 1
    "freepats/e-guitar-FSBS-dist1:e-guitar-dist1"
    # GM 30: Electric guitar distortion 2
    "freepats/e-guitar-FSBS-dist2:e-guitar-dist2"
    # GM 31: Electric guitar direct
    "freepats/e-guitar-FSBS-direct:e-guitar-direct"
    # GM 33: Electric bass
    "freepats/electric-bass-YR:electric-bass"
    # GM 35: Fretless bass (lately-bass)
    "freepats/lately-bass:lately-bass"
    # GM 38: Synth bass 1
    "freepats/synth-bass-1:synth-bass-1"
    # GM 39: Synth bass 2
    "freepats/synth-bass-2:synth-bass-2"
    # GM 50: Synth strings 1
    "freepats/synth-strings-1:synth-strings-1"
    # GM 51: Synth strings 2
    "freepats/synth-strings-2:synth-strings-2"
    # GM 54: Synth choir
    "freepats/synth-pad-choir:synth-choir"
    # GM 62: Synth brass 1
    "freepats/synth-brass-1:synth-brass-1"
    # GM 63: Synth brass 2
    "freepats/synth-brass-2:synth-brass-2"
    # GM 79: Ocarina
    "freepats/ocarina1:ocarina"
    # GM 80: Lead square
    "freepats/synth-square:lead-square"
    # GM 82: Lead calliope
    "freepats/synth-calliope:lead-calliope"
    # GM 86: Lead fifths
    "freepats/synth-fifths:lead-fifths"
    # GM 87: Lead bass+lead
    "freepats/synth-bass-lead:lead-bass-lead"
    # GM 88: Pad new age
    "freepats/new-age:pad-new-age"
    # GM 91: Pad choir
    "freepats/synth-pad-choir:pad-choir"
    # GM 92: Pad bowed
    "freepats/synth-pad-bowed:pad-bowed"
    # GM 95: Pad sweep
    "freepats/sweep-pad:pad-sweep"
    # GM 97: FX soundtrack
    "freepats/synth-soundtrack:fx-soundtrack"
    # GM 98: FX crystal
    "freepats/synth-crystal:fx-crystal"
    # GM 101: FX goblins
    "freepats/synth-goblins:fx-goblins"
    # GM 103: FX sci-fi
    "freepats/synth-scifi:fx-sci-fi"
    # GM 109: Bagpipe
    "freepats/bagpipe:bagpipe"
    # GM 118: Synth drum
    "freepats/synthesizer-percussion:synth-drum"
  )

  local success=0
  local failed=0
  local failed_names=""

  for entry in "${repos[@]}"; do
    local repo_path="${entry%%:*}"
    local dest_name="${entry##*:}"
    local repo_url="https://github.com/${repo_path}.git"
    local dest_dir="$lib_dir/$dest_name"

    if git_clone_with_retry "$repo_url" "$dest_dir" "$dest_name"; then
      rm -rf "$dest_dir/.git"
      success=$((success + 1))
    else
      echo "  FAILED: $dest_name from $repo_url"
      failed=$((failed + 1))
      failed_names="$failed_names $dest_name"
    fi
  done

  echo ""
  echo "  FreePats: $success succeeded, $failed failed"

  if [ "$failed" -gt 0 ]; then
    echo "  ERROR: Failed repos:$failed_names"
    echo "  Aborting — no partial uploads."
    return 1
  fi

  upload_library "freepats" "$lib_dir" "freepats"
}

# --- Library: VPO (~618 MB) ---
download_vpo() {
  local lib_dir="$WORK_DIR/vpo-src"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: Virtual Playing Orchestra 3.2.4 (~618 MB)"
  echo "================================================================"

  # VPO requires TWO downloads: WAV wave files + SFZ scripts.
  # The website uses redirect links — we follow them with a browser UA to get
  # the actual Google Drive / direct URLs, then download those.

  rm -rf "$lib_dir"
  mkdir -p "$lib_dir"

  # Step 1: Get redirect URLs from virtualplaying.com
  echo "  Resolving download URLs..."
  local wave_url
  wave_url=$(python3 -c "
import requests
h = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'}
r = requests.get('https://virtualplaying.com/go/virtual-playing-orchestra-v3-1-wave-files-gdrive/', allow_redirects=False, headers=h, timeout=30)
if r.status_code in (301, 302):
    print(r.headers['Location'])
else:
    exit(1)
" 2>/dev/null) || {
    echo "  ERROR: Could not resolve wave files download URL"
    return 1
  }

  local scripts_url
  scripts_url=$(python3 -c "
import requests
h = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'}
r = requests.get('https://virtualplaying.com/go/virtual-playing-orchestra-v3-2-4-standard-scripts/', allow_redirects=False, headers=h, timeout=30)
if r.status_code in (301, 302):
    print(r.headers['Location'])
else:
    exit(1)
" 2>/dev/null) || {
    echo "  ERROR: Could not resolve scripts download URL"
    return 1
  }

  echo "  Wave URL: $wave_url"
  echo "  Scripts URL: $scripts_url"

  # Step 2: Download wave files from Google Drive using gdown
  local waves_path="$WORK_DIR/vpo-waves.zip"
  echo "  Downloading wave files from Google Drive..."
  local gdrive_id
  gdrive_id=$(echo "$wave_url" | grep -o 'id=[^&]*' | sed 's/id=//')
  if [ -z "$gdrive_id" ]; then
    echo "  ERROR: Could not extract Google Drive ID from: $wave_url"
    return 1
  fi

  if ! python3 -m gdown "$gdrive_id" -O "$waves_path" 2>&1; then
    echo "  ERROR: Google Drive download failed"
    return 1
  fi

  if [ ! -s "$waves_path" ]; then
    echo "  ERROR: Wave file download is empty"
    return 1
  fi
  echo "  Waves downloaded: $(du -h "$waves_path" | cut -f1)"

  # Step 3: Download SFZ scripts (direct download)
  local scripts_path="$WORK_DIR/vpo-scripts.zip"
  echo "  Downloading SFZ scripts..."
  if ! python3 -c "
import requests
h = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'}
r = requests.get('$scripts_url', headers=h, timeout=60)
r.raise_for_status()
with open('$scripts_path', 'wb') as f:
    f.write(r.content)
print(f'  Downloaded: {len(r.content)} bytes')
" 2>&1; then
    echo "  ERROR: Scripts download failed"
    return 1
  fi

  # Step 4: Extract both into the same directory
  echo "  Extracting waves..."
  unzip -q -o "$waves_path" -d "$lib_dir" || { echo "  ERROR: Wave extraction failed"; return 1; }
  echo "  Extracting scripts..."
  unzip -q -o "$scripts_path" -d "$lib_dir" || { echo "  ERROR: Scripts extraction failed"; return 1; }
  rm -f "$waves_path" "$scripts_path"

  # Find the VPO root directory
  local vpo_root=$(find "$lib_dir" -maxdepth 1 -type d ! -name "$(basename "$lib_dir")" | head -1)
  if [ -z "$vpo_root" ]; then
    vpo_root="$lib_dir"
  fi

  local sfz_count=$(find "$vpo_root" -name '*.sfz' | wc -l | tr -d ' ')
  local wav_count=$(find "$vpo_root" -name '*.wav' | wc -l | tr -d ' ')
  echo "  VPO root: $vpo_root"
  echo "  SFZ files: $sfz_count"
  echo "  WAV files: $wav_count"

  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found after extraction"
    return 1
  fi
  if [ "$wav_count" -eq 0 ]; then
    echo "  ERROR: No WAV files found after extraction"
    return 1
  fi

  upload_library "vpo" "$vpo_root" "vpo"
}

# --- Library: Karoryfer (~700 MB across 3 instruments) ---
download_karoryfer() {
  local lib_dir="$WORK_DIR/karoryfer"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: Karoryfer Samples (3 instruments, ~700 MB)"
  echo "================================================================"

  rm -rf "$lib_dir"
  mkdir -p "$lib_dir"

  # Karoryfer instruments are on the sfzinstruments GitHub org
  local repos=(
    "sfzinstruments/karoryfer.meatbass:meatbass"
    "sfzinstruments/karoryfer.bear-sax:bear-sax"
    "sfzinstruments/karoryfer.weresax:weresax"
  )

  local success=0
  local failed=0
  for entry in "${repos[@]}"; do
    local repo_path="${entry%%:*}"
    local dest_name="${entry##*:}"
    local repo_url="https://github.com/${repo_path}.git"
    local dest_dir="$lib_dir/$dest_name"

    if git_clone_with_retry "$repo_url" "$dest_dir" "$dest_name"; then
      rm -rf "$dest_dir/.git"
      success=$((success + 1))
    else
      echo "  FAILED: $dest_name"
      failed=$((failed + 1))
    fi
  done

  echo "  Karoryfer: $success/3 instruments downloaded"

  if [ "$success" -eq 0 ]; then
    echo "  ERROR: No Karoryfer instruments downloaded"
    return 1
  fi

  upload_library "karoryfer" "$lib_dir" "karoryfer"
}

# --- Library: Standard Guitar (~715 MB) ---
download_standard_guitar() {
  local lib_dir="$WORK_DIR/standard-guitar-src"
  echo ""
  echo "================================================================"
  echo "  LIBRARY: Standard Guitar - Unreal Instruments (~715 MB)"
  echo "================================================================"

  # Standard Guitar is hosted on Google Drive (RAR archive, 716 MB).
  # Google Drive ID: 1uoV7icZV1_IjiOGKM7Wm5_K5UkF41Fm3
  # Source: https://sfzinstruments.github.io/guitars/standard_guitar/
  local rar_path="$WORK_DIR/standard-guitar.rar"
  local gdrive_id="1uoV7icZV1_IjiOGKM7Wm5_K5UkF41Fm3"

  echo "  Downloading from Google Drive..."
  if ! python3 -m gdown "$gdrive_id" -O "$rar_path" 2>&1; then
    echo "  ERROR: Google Drive download failed"
    return 1
  fi

  if [ ! -s "$rar_path" ]; then
    echo "  ERROR: Downloaded file is empty"
    return 1
  fi
  echo "  Downloaded: $(du -h "$rar_path" | cut -f1)"

  # Extract RAR archive (requires unar — install with: brew install unar)
  echo "  Extracting RAR archive..."
  rm -rf "$lib_dir"
  mkdir -p "$lib_dir"
  if ! unar -f -o "$lib_dir" "$rar_path" 2>&1; then
    echo "  ERROR: RAR extraction failed (install unar: brew install unar)"
    return 1
  fi
  rm -f "$rar_path"

  # Find the extracted directory (usually UI_Standard_Guitar/)
  local inner_dir=$(find "$lib_dir" -maxdepth 1 -type d ! -name "$(basename "$lib_dir")" | head -1)
  if [ -z "$inner_dir" ]; then
    inner_dir="$lib_dir"
  fi

  local sfz_count=$(find "$inner_dir" -name '*.sfz' | wc -l | tr -d ' ')
  if [ "$sfz_count" -eq 0 ]; then
    echo "  ERROR: No SFZ files found after extraction"
    return 1
  fi
  echo "  SFZ files found: $sfz_count"

  upload_library "standard-guitar" "$inner_dir" "standard-guitar"
}

# =======================================================================
# Main
# =======================================================================

init_status

# Library processing order (smallest to largest)
ALL_LIBRARIES=(
  "hamorg"
  "jsteeldrum"
  "mtg-solosax"
  "freepats"
  "vcsl"
  "discord-gm"
  "vpo"
  "karoryfer"
  "standard-guitar"
)

echo "=== Backend SFZ Library Downloader ==="
echo ""
echo "  Work directory: $WORK_DIR"
echo "  Status file:    $STATUS_FILE"
echo "  Libraries:      ${#ALL_LIBRARIES[@]}"
if [ -n "$TARGET_LIBRARY" ]; then
  echo "  Target:         $TARGET_LIBRARY only"
fi
echo ""

TOTAL_SUCCESS=0
TOTAL_FAILED=0
TOTAL_SKIPPED=0

for lib in "${ALL_LIBRARIES[@]}"; do
  # Skip if not the target library (when --library is set)
  if [ -n "$TARGET_LIBRARY" ] && [ "$lib" != "$TARGET_LIBRARY" ]; then
    continue
  fi

  # Skip if already completed (unless --force)
  current_status=$(get_status "$lib")
  if [ "$current_status" = "completed" ] && [ "$FORCE" != "true" ]; then
    echo "  SKIP: $lib (already completed — use --force to re-process)"
    TOTAL_SKIPPED=$((TOTAL_SKIPPED + 1))
    continue
  fi

  set_status "$lib" "in_progress"

  # Call the library-specific download function
  if "download_${lib//-/_}" 2>&1; then
    set_status "$lib" "completed"
    TOTAL_SUCCESS=$((TOTAL_SUCCESS + 1))
  else
    set_status "$lib" "failed" "see output above"
    TOTAL_FAILED=$((TOTAL_FAILED + 1))
    echo ""
    echo "  FAILED: $lib — continuing with next library"
  fi
done

echo ""
echo "================================================================"
echo "  FINAL SUMMARY"
echo "================================================================"
echo "  Completed: $TOTAL_SUCCESS"
echo "  Skipped:   $TOTAL_SKIPPED"
echo "  Failed:    $TOTAL_FAILED"

if [ "$TOTAL_FAILED" -gt 0 ]; then
  echo ""
  echo "  To retry failed libraries, re-run this script."
  echo "  To retry a specific library: $0 --library <id>"
  echo "  To force re-process: $0 --library <id> --force"
  exit 1
fi
