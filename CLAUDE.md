# Project Guidelines

## Code Style Rules
- **NO FALLBACKS.** Never add fallback/backup code paths. If something should work, make it work. Don't silently degrade to an inferior approach.

## Audio Tuning
- **All audio and musical tuning constants** must be defined in the central config files:
  - Frontend: `packages/audio-bridge/src/audioConfig.ts`
  - Backend: `packages/audio-renderer/src/audioConfig.ts`
- Never hardcode audio tuning values inline. Import from the config files.
- Values that must match across frontend/backend are duplicated in each config with comments.

## Cloudflare R2 Asset Structure
- **Bucket**: `music-composer-assets` (Asia-Pacific region)
- **Public URL**: `https://pub-8bac0334439c493dae12f9e622bc36fe.r2.dev`

**R2 directory layout:**
```
music-composer-assets/
  soundfonts/            # Frontend: GM instrument samples (OGG, browser-optimized)
  splendid-grand-piano/  # Frontend: SplendidGrandPiano piano samples (OGG)
  vcsl/                  # Frontend: VCSL samples (OGG, browser-optimized)
  drum-machines/         # Frontend: TR-808 drum samples
  backend-instruments/   # Backend: high-quality WAV+SFZ/SF2 archives for sfizz/FluidSynth
```

- **Frontend assets** (top-level folders): browser-optimized formats (OGG) loaded by smplr in the browser. URL constants in `packages/audio-bridge/src/audioConfig.ts` (`R2_SOUNDFONT_URL`, `R2_PIANO_URL`, `R2_VCSL_URL`, `R2_DRUM_MACHINE_URL`).
- **Backend assets** (`backend-instruments/`): full-quality WAV+SFZ archives for offline rendering with sfizz/FluidSynth. Managed via `apps/backend/instruments.json` manifest + `scripts/download-instruments.ts`. Currently contains Salamander Grand Piano (708 MiB, 3-part split due to wrangler 300 MiB limit).
- Frontend and backend assets are **completely separate** — same instruments may exist in both at different quality levels.

## Cloudflare R2 Uploads
- **Always include cache headers** when uploading assets to R2:
  `--cache-control "public, max-age=31536000, immutable" --content-type <mime-type>`
- **Files with `#` in the name**: R2 public access does NOT URL-decode `%23` to `#`. Upload with literal `%23` in the key so browser requests match. Example: file `PP-C#1.ogg` must be uploaded as key `splendid-grand-piano/PP-C%231.ogg`.
- Always use `--remote` flag (without it, wrangler writes to local simulator).
- **Large files (>300 MiB)**: Split with `split -b 250m` before upload. Download script reassembles parts.
