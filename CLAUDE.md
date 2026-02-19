# Project Guidelines

## Code Style Rules
- **NO FALLBACKS.** Never add fallback/backup code paths. If something should work, make it work. Don't silently degrade to an inferior approach.

## Audio Tuning
- **All audio and musical tuning constants** must be defined in the central config files:
  - Frontend: `packages/audio-bridge/src/audioConfig.ts`
  - Backend: `packages/audio-renderer/src/audioConfig.ts`
- Never hardcode audio tuning values inline. Import from the config files.
- Values that must match across frontend/backend are duplicated in each config with comments.

## Cloudflare R2 Uploads
- **Always include cache headers** when uploading assets to R2:
  `--cache-control "public, max-age=31536000, immutable" --content-type <mime-type>`
- **Files with `#` in the name**: R2 public access does NOT URL-decode `%23` to `#`. Upload with literal `%23` in the key so browser requests match. Example: file `PP-C#1.ogg` must be uploaded as key `splendid-grand-piano/PP-C%231.ogg`.
- Always use `--remote` flag (without it, wrangler writes to local simulator).
