# Plan 11-03 Summary: Salamander R2 Upload + Manifest System

## Status: COMPLETE

## What was built
Manifest-based backend instrument download system replacing direct download from freepats.zenvoid.org.

## Key files
### Created
- `scripts/upload-salamander-to-r2.sh` — Archives Salamander locally, splits into 250 MiB chunks (wrangler 300 MiB limit), uploads all parts to R2
- `apps/backend/instruments.json` — Manifest with Salamander entry (SHA256, sizeBytes, parts count)
- `apps/backend/scripts/download-instruments.ts` — TypeScript manifest-based downloader with multi-part support, SHA256 verification, progress display, idempotent re-runs

### Modified
- `apps/backend/scripts/download-soundfont.sh` — Updated wrapper to call new manifest-based downloader
- `apps/backend/package.json` — Added `tsx` devDependency, `download-instruments` script

## Upload results
- **Salamander Grand Piano**: 3 parts (250 MiB + 250 MiB + 208 MiB = 708 MiB total)
- SHA256: `5d106ac4a43384bc435936740e2733cc7fa4681292485d05ec18b7dbbabb4b4a`

## Decisions
- Multi-part upload: wrangler has 300 MiB single-file limit, so archive is split into 250 MiB chunks
- Download script concatenates parts, verifies SHA256 of combined archive, then extracts
- `.sha256` marker file in extract directory enables idempotent skip on re-run
- Used actual Salamander directory name `SalamanderGrandPiano-SFZ+FLAC-V3+20200602` (matches existing backend code)
- Manifest designed for Phase 12 extensibility (add more instruments as entries)

## Self-Check: PASSED
- Download from R2: all 3 parts download, concatenate, checksum verified
- Extraction: SFZ file exists at expected path
- Idempotent: second run shows "SKIP: Salamander Grand Piano V3 (already downloaded, checksum matches)"
