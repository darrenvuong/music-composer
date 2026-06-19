# API

Music Composer is **client-first**: notation, playback, MIDI/PDF export, and
full client-side audio export (mix + per-track stems, MP3/WAV) run entirely in
the browser. The backend documented here is **optional** — it adds only a
higher-fidelity server-side "studio" audio render.

The web app calls the backend only when `VITE_API_URL` is set (default
`http://localhost:3000`).

---

## Backend HTTP API

Express server (`apps/backend`). CORS allows `GET, POST, OPTIONS`; it exposes
`Content-Disposition` and `Content-Length` for file downloads. JSON body limit
is 50 MB.

### `GET /health`
Liveness check for the server itself.

**200**
```json
{ "status": "ok", "timestamp": "2026-06-18T00:00:00.000Z" }
```

### `GET /api/export/health`
Readiness of the audio export service (initializes the renderer, reports which
engine and soundfont directory are active).

**200**
```json
{ "status": "ok", "renderer": "sfizz", "soundfontsDir": "/app/assets/soundfonts" }
```
**503** — export service unavailable
```json
{ "status": "error", "message": "<reason>" }
```

### `POST /api/export/audio`
Render a composition to a single mixed-down audio file server-side.

**Request body**
```jsonc
{
  "composition": { /* Composition (see ARCHITECTURE.md → Data model) */ },
  "format": "mp3",       // "mp3" | "wav"  (default "mp3")
  "quality": "high"      // "standard" | "high" | "studio"  (default "high")
}
```

**Quality presets**

| Quality  | Sample rate | MP3 bitrate |
|----------|-------------|-------------|
| standard | 44.1 kHz    | 128 kbps    |
| high     | 48 kHz      | 192 kbps    |
| studio   | 96 kHz      | 320 kbps    |

**Response** — binary audio with
`Content-Type: audio/mpeg` or `audio/wav`,
`Content-Disposition: attachment; filename="..."`,
`Content-Length: <bytes>`.

**Errors**
| Status | When |
|--------|------|
| 400 | Missing/invalid `composition` (needs `id` + `tracks`), bad `format`, or bad `quality` |
| 500 | Render failure (body: `{ "error": "<message>" }`) |

A typed client lives in `packages/api-client`.

---

## Client-side export API (`audio-bridge`)

No server required. All return a `Blob` (or trigger a download in the hook).

| Function | Output |
|----------|--------|
| `exportMix(composition, { format, onProgress })` | Single mixed-down MP3/WAV of the whole piece |
| `exportStem(composition, track, { format })` | One track as MP3/WAV |
| `exportAllStems(composition, { format })` | Every track as separate stems |
| `startRecording(masterOutput)` | `RecordingSession` capturing live playback → WebM |

`exportMix` renders each track through an `OfflineAudioContext` with real smplr
samples, sums them into one stereo buffer (peak-limited to avoid clipping), and
encodes via lamejs (MP3) or audiobuffer-to-wav (WAV). It throws if samples fail
to load rather than producing placeholder audio.

In the web app these are wired through the `useExport` hook
(`exportMidi`, `exportPdf`, `exportMixedAudio`, `exportAudio` [backend],
`startFrontendMixRecording`).

## Other client-side exporters

| Package | Entry | Output |
|---------|-------|--------|
| `midi-exporter` | `compositionToMidiBlob(composition)` | `.mid` |
| `pdf-exporter` | `exportSheetMusicToPdf(svg, meta)` | `.pdf` |
| `midi-transcriber` | `transcribeMidi(buffer)` → `toComposition()` | `Composition` (import) |
