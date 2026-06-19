# Music Composer — Web

React 19 + Vite frontend. This is the primary Music Composer client (notation
editor, playback, and export). It runs fully standalone — no backend required
for notation, playback, MIDI/PDF, or client-side audio export.

```bash
pnpm --filter web dev          # dev server (http://localhost:5173)
pnpm --filter web build        # production build → dist/
pnpm --filter web test         # unit tests (Vitest)
pnpm --filter web test:e2e     # end-to-end tests (Playwright)
```

### Environment

| Var | Purpose | Default |
|-----|---------|---------|
| `VITE_API_URL` | Backend base URL for the optional server-side "studio" audio render. When unset, the backend export option is hidden and client-side mix export is used. | `http://localhost:3000` |

See the repo root for [ARCHITECTURE.md](../../ARCHITECTURE.md) and
[API.md](../../API.md).
