# Project Guidelines

## Code Style Rules
- **NO FALLBACKS.** Never add fallback/backup code paths. If something should work, make it work. Don't silently degrade to an inferior approach.

## Audio Tuning
- **All audio and musical tuning constants** must be defined in the central config files:
  - Frontend: `packages/audio-bridge/src/audioConfig.ts`
  - Backend: `packages/audio-renderer/src/audioConfig.ts`
- Never hardcode audio tuning values inline. Import from the config files.
- Values that must match across frontend/backend are duplicated in each config with comments.
