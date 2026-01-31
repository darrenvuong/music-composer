# Phase 6: Export Capabilities - Research

**Researched:** 2026-01-31
**Domain:** File export systems (MIDI, audio rendering, PDF generation)
**Confidence:** MEDIUM

## Summary

This phase requires implementing three distinct export pipelines: MIDI file generation, server-side audio rendering to MP3/WAV, and client-side PDF sheet music generation. Each export format has different technical requirements and established libraries.

The project already uses @tonejs/midi (v2.0.28) for MIDI parsing and VexFlow (v5.0.0) for notation rendering, which will be leveraged for MIDI export and PDF generation respectively. Server-side audio rendering requires new infrastructure using FluidSynth with the Salamander Grand Piano soundfont (per project decisions).

The standard approach separates concerns: MIDI export is client-side using existing libraries, audio rendering is server-side using FluidSynth bindings or WebAssembly, and PDF generation is client-side using VexFlow's SVG output converted to PDF via svg2pdf.js + jsPDF.

**Primary recommendation:** Use @tonejs/midi for MIDI export (already in project), js-synthesizer (WebAssembly FluidSynth) for server audio rendering, fluent-ffmpeg for WAV→MP3 conversion, and svg2pdf.js + jsPDF for PDF generation from VexFlow SVG output.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @tonejs/midi | 2.0.28 | MIDI file creation/export | Already in project, standard for MIDI in JavaScript ecosystem |
| VexFlow | 5.0.0 | Music notation rendering | Already in project, outputs to SVG/Canvas |
| js-synthesizer | 1.11.0+ | Server-side audio rendering via WebAssembly FluidSynth | Pure Node.js solution, no binary dependencies |
| fluent-ffmpeg | latest | Audio format conversion (WAV→MP3) | Industry standard wrapper for FFmpeg |
| jsPDF | latest | PDF document generation | Most popular PDF library for JavaScript |
| svg2pdf.js | 2.7.0+ | SVG to PDF conversion | Official jsPDF integration for SVG |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| node-lame | latest | Direct LAME MP3 encoding | Alternative to FFmpeg for MP3 conversion if simpler needs |
| fluidnode | latest | Native FluidSynth bindings | Alternative if native bindings preferred over WASM |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| js-synthesizer | fluidnode | Requires FluidSynth binary installed on server vs pure Node.js WASM solution |
| fluent-ffmpeg | node-lame | FFmpeg more versatile for multiple formats vs LAME only does MP3 |
| svg2pdf.js + jsPDF | html2canvas + jsPDF | SVG preserves vector quality vs rasterized canvas approach |

**Installation:**
```bash
# Core exports
npm install @tonejs/midi  # Already installed in midi-transcriber package
npm install vexflow        # Already installed in root

# Server-side audio rendering
npm install js-synthesizer
npm install fluent-ffmpeg

# PDF generation (client-side)
npm install jspdf svg2pdf.js
```

**System Dependencies:**
```bash
# For fluent-ffmpeg (server)
# Install FFmpeg on server - required for WAV→MP3 conversion
# macOS: brew install ffmpeg
# Ubuntu: apt-get install ffmpeg
```

## Architecture Patterns

### Recommended Project Structure
```
packages/
├── midi-exporter/          # MIDI export logic
│   ├── src/
│   │   ├── MidiExporter.ts # Convert composition → @tonejs/midi
│   │   └── index.ts
│   └── package.json        # deps: @tonejs/midi, types
├── audio-renderer/         # Server-side audio rendering
│   ├── src/
│   │   ├── FluidSynthRenderer.ts  # js-synthesizer wrapper
│   │   ├── AudioConverter.ts      # fluent-ffmpeg WAV→MP3
│   │   └── index.ts
│   └── package.json        # deps: js-synthesizer, fluent-ffmpeg
└── pdf-exporter/           # Client-side PDF generation
    ├── src/
    │   ├── VexFlowPDFExporter.ts  # VexFlow SVG → PDF
    │   └── index.ts
    └── package.json        # deps: jspdf, svg2pdf.js

apps/backend/
└── src/
    ├── routes/
    │   └── export.ts       # POST /api/export/audio endpoint
    └── services/
        └── exportService.ts # Audio rendering orchestration
```

### Pattern 1: MIDI Export (Client-Side)
**What:** Convert composition data structure to MIDI binary using @tonejs/midi
**When to use:** User clicks "Export MIDI" button
**Example:**
```typescript
// Source: https://github.com/Tonejs/Midi
import { Midi } from '@tonejs/midi';

export function exportCompositionToMidi(composition: Composition): ArrayBuffer {
  const midi = new Midi();

  // Set header metadata
  midi.header.name = composition.title;
  midi.header.setTempo(0, composition.tempo);
  midi.header.timeSignatures = [{
    ticks: 0,
    timeSignature: [composition.timeSignature.numerator, composition.timeSignature.denominator]
  }];

  // Create track per voice
  composition.voices.forEach(voice => {
    const track = midi.addTrack();
    track.name = voice.name;
    track.channel = 0; // Piano on channel 0
    track.instrument.number = 0; // Acoustic Grand Piano

    // Add notes
    voice.notes.forEach(note => {
      track.addNote({
        midi: note.pitch,
        time: note.startTime,
        duration: note.duration,
        velocity: note.velocity / 127 // Normalize 0-127 to 0-1
      });
    });

    // Add control changes (pedal events)
    voice.pedalEvents?.forEach(pedal => {
      track.addCC({
        number: 64, // Sustain pedal
        value: pedal.pressed ? 127 : 0,
        time: pedal.time
      });
    });
  });

  return midi.toArray();
}
```

### Pattern 2: Server-Side Audio Rendering
**What:** Render MIDI to high-quality audio using FluidSynth via js-synthesizer
**When to use:** User requests MP3/WAV export from server
**Example:**
```typescript
// Source: https://github.com/jet2jet/js-synthesizer
import JSSynth from 'js-synthesizer';
const libfluidsynth = require('js-synthesizer/libfluidsynth');

export async function renderMidiToWav(
  midiData: ArrayBuffer,
  soundfontPath: string
): Promise<Buffer> {
  // Initialize
  JSSynth.Synthesizer.initializeWithFluidSynthModule(libfluidsynth);
  await JSSynth.waitForReady();

  const synth = new JSSynth.Synthesizer();
  await synth.init(44100); // Sample rate

  // Load soundfont
  const sfBuffer = await fs.readFile(soundfontPath);
  await synth.loadSFont(sfBuffer);

  // Load MIDI
  await synth.addSMFDataToPlayer(midiData);

  // Render to buffer
  await synth.playPlayer();
  const frames = await synth.render(); // Returns raw audio frames

  // Convert frames to WAV buffer
  return createWavBuffer(frames, 44100);
}
```

### Pattern 3: WAV to MP3 Conversion
**What:** Convert rendered WAV audio to MP3 using fluent-ffmpeg
**When to use:** After FluidSynth rendering, when user requests MP3 format
**Example:**
```typescript
// Source: https://github.com/fluent-ffmpeg/node-fluent-ffmpeg
import ffmpeg from 'fluent-ffmpeg';

export function convertWavToMp3(
  wavBuffer: Buffer,
  quality: 'standard' | 'high' | 'studio'
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const bitrates = {
      standard: '128k',
      high: '192k',
      studio: '320k'
    };

    const chunks: Buffer[] = [];

    ffmpeg()
      .input(Readable.from(wavBuffer))
      .inputFormat('wav')
      .audioCodec('libmp3lame')
      .audioBitrate(bitrates[quality])
      .format('mp3')
      .on('error', reject)
      .on('end', () => resolve(Buffer.concat(chunks)))
      .pipe()
      .on('data', chunk => chunks.push(chunk));
  });
}
```

### Pattern 4: PDF Export from VexFlow
**What:** Convert VexFlow SVG rendering to PDF using svg2pdf.js
**When to use:** User clicks "Export PDF" button
**Example:**
```typescript
// Source: https://github.com/yWorks/svg2pdf.js
import { jsPDF } from 'jspdf';
import 'svg2pdf.js';

export async function exportSheetMusicToPdf(
  svgElement: SVGElement,
  metadata: { title: string; composer: string }
): Promise<Blob> {
  // A4 dimensions in points (210mm x 297mm)
  const doc = new jsPDF('portrait', 'pt', 'a4');

  // Get SVG dimensions
  const bbox = svgElement.getBBox();
  const width = bbox.width;
  const height = bbox.height;

  // Convert SVG to PDF
  await doc.svg(svgElement, {
    x: 20,
    y: 20,
    width: width,
    height: height
  });

  // Add metadata
  doc.setProperties({
    title: metadata.title,
    author: metadata.composer,
    creator: 'Music Composer App'
  });

  return doc.output('blob');
}
```

### Pattern 5: Browser File Download with Progress
**What:** Download file with progress tracking and preview
**When to use:** All export operations
**Example:**
```typescript
// Source: https://javascript.info/fetch-progress
export async function downloadFileWithProgress(
  url: string,
  onProgress: (loaded: number, total: number) => void
): Promise<Blob> {
  const response = await fetch(url);

  const contentLength = +response.headers.get('Content-Length')!;
  const reader = response.body!.getReader();

  let receivedLength = 0;
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    chunks.push(value);
    receivedLength += value.length;

    onProgress(receivedLength, contentLength);
  }

  return new Blob(chunks);
}

// Trigger download
export function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

### Anti-Patterns to Avoid
- **Client-side audio rendering:** FluidSynth rendering is CPU-intensive; must be server-side to avoid blocking UI
- **Rasterizing sheet music:** Using html2canvas degrades quality; preserve vector graphics with SVG→PDF
- **Blocking downloads:** Large files should stream with progress tracking, not load entirely into memory first
- **Ignoring MIDI Track 0 rules:** Track 0 should contain only tempo/meta events, not notes (causes import failures in DAWs)

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| MIDI binary format | Custom MIDI encoder | @tonejs/midi | MIDI spec is complex (variable-length encoding, running status, meta events) |
| Audio synthesis | Web Audio API synthesis | FluidSynth (js-synthesizer) | Professional soundfont rendering requires specialized DSP and sample playback |
| MP3 encoding | Custom LAME bindings | fluent-ffmpeg or node-lame | MP3 encoding is patent-encumbered and complex; use battle-tested libraries |
| PDF generation | Canvas → image → PDF | svg2pdf.js | Preserves vector quality, text searchability, smaller file sizes |
| WAV file format | Manual WAV header writing | Audio libraries with WAV export | WAV format has edge cases (RIFF chunks, format variants) |
| Progress tracking | setTimeout polling | Fetch ReadableStream | Native browser API for precise progress, no polling overhead |

**Key insight:** Music file formats (MIDI, audio, PDF) are deceptively complex with many edge cases. Using established libraries ensures compatibility with DAWs, media players, and PDF viewers.

## Common Pitfalls

### Pitfall 1: MIDI Track 0 Contains Notes
**What goes wrong:** Exported MIDI files fail to import correctly in DAWs (Logic, Ableton, GarageBand)
**Why it happens:** MIDI Type 1 format requires Track 0 to contain only meta events (tempo, time signature, key signature) with no note events
**How to avoid:** Create Track 0 first with only header metadata, then create separate tracks for each voice's notes
**Warning signs:** DAW shows no instruments/notes after import, or import fails entirely

### Pitfall 2: Velocity Range Confusion
**What goes wrong:** Round-trip MIDI export→import loses dynamics (all notes same volume)
**Why it happens:** @tonejs/midi expects velocity as 0-1 float, but MIDI stores as 0-127 integer
**How to avoid:** Always convert: `velocity: note.velocity / 127` when writing, `velocity * 127` when reading
**Warning signs:** All notes play at same volume, or velocities capped at 100

### Pitfall 3: Server Audio Rendering Blocks Event Loop
**What goes wrong:** Server becomes unresponsive during audio rendering, times out for large compositions
**Why it happens:** FluidSynth rendering is CPU-intensive and synchronous
**How to avoid:** Use worker threads or job queue (Bull, BullMQ) for audio rendering; respond with job ID immediately, poll for completion
**Warning signs:** Server requests time out, CPU spikes to 100%, other endpoints become slow

### Pitfall 4: FFmpeg Not Installed on Server
**What goes wrong:** MP3 conversion fails with "ffmpeg not found" error
**Why it happens:** fluent-ffmpeg is a wrapper that requires FFmpeg binary installed on system
**How to avoid:** Document FFmpeg as system dependency, add health check endpoint to verify FFmpeg availability
**Warning signs:** Works locally but fails in production/Docker, conversion endpoints return 500 errors

### Pitfall 5: SVG Transparency Lost in PDF
**What goes wrong:** PDF sheet music has white boxes over staff lines or incorrect backgrounds
**Why it happens:** Not all PDF libraries handle SVG transparency correctly
**How to avoid:** Use svg2pdf.js (specifically designed for this), or ensure VexFlow SVG has explicit white background
**Warning signs:** PDF looks different from browser display, overlapping elements have backgrounds

### Pitfall 6: Large File Memory Overflow
**What goes wrong:** Server crashes when rendering long compositions (>5 minutes)
**Why it happens:** Loading entire audio buffer into memory before streaming
**How to avoid:** Stream audio data in chunks using Node.js streams, set memory limits for rendering jobs
**Warning signs:** "JavaScript heap out of memory" errors, server crashes on large files

### Pitfall 7: CORS Headers Missing for Audio Preview
**What goes wrong:** Browser blocks audio preview playback from server
**Why it happens:** Audio blob served from different origin without CORS headers
**How to avoid:** Set `Access-Control-Allow-Origin` and `Access-Control-Allow-Methods` headers on export endpoints
**Warning signs:** Audio downloads but won't play, CORS errors in browser console

### Pitfall 8: Soundfont Not Loaded Before Rendering
**What goes wrong:** Audio renders as silence or with wrong instrument
**Why it happens:** FluidSynth renders before soundfont fully loaded
**How to avoid:** Always await soundfont loading promises before calling render
**Warning signs:** First render fails but subsequent ones work, inconsistent audio output

## Code Examples

Verified patterns from official sources:

### Creating MIDI with Metadata
```typescript
// Source: https://github.com/Tonejs/Midi/blob/master/README.md
const midi = new Midi();

// Header metadata
midi.header.name = "Composition Title";
midi.header.setTempo(0, 120); // 120 BPM at time 0

// Time signature (4/4)
midi.header.timeSignatures = [{
  ticks: 0,
  timeSignature: [4, 4],
  measures: 0
}];

// Key signature (C major)
midi.header.keySignatures = [{
  ticks: 0,
  key: "C",
  scale: "major"
}];

// Create tracks and export
const track = midi.addTrack();
track.instrument.number = 0; // Acoustic Grand Piano (GM)
// ... add notes ...

const buffer = new Buffer(midi.toArray());
fs.writeFileSync("output.mid", buffer);
```

### Streaming Audio Response from Express
```typescript
// Source: https://medium.com/@richard534/uploading-streaming-audio-using-nodejs-express-mongodb-gridfs-b031a0bcb20f
app.get('/api/export/audio/:id', async (req, res) => {
  const { id } = req.params;
  const audioPath = await getAudioPath(id);

  const stat = fs.statSync(audioPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    // Handle range requests (seeking)
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;

    const stream = fs.createReadStream(audioPath, { start, end });

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': 'audio/mpeg',
    });

    stream.pipe(res);
  } else {
    // Full file
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'audio/mpeg',
      'Access-Control-Allow-Origin': '*'
    });

    fs.createReadStream(audioPath).pipe(res);
  }
});
```

### React Component with Download Progress
```typescript
// Source: https://lukman.hashnode.dev/react-file-download-with-progress-bar
export function ExportButton({ exportUrl, filename }: Props) {
  const [progress, setProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);

    try {
      const response = await fetch(exportUrl);
      const contentLength = +response.headers.get('Content-Length')!;
      const reader = response.body!.getReader();

      let receivedLength = 0;
      const chunks: Uint8Array[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        chunks.push(value);
        receivedLength += value.length;
        setProgress((receivedLength / contentLength) * 100);
      }

      const blob = new Blob(chunks);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
      setProgress(0);
    }
  };

  return (
    <div>
      <button onClick={handleDownload} disabled={downloading}>
        {downloading ? `Downloading... ${progress.toFixed(0)}%` : 'Download'}
      </button>
      {downloading && (
        <div style={{ width: '100%', height: 4, background: '#eee' }}>
          <div style={{ width: `${progress}%`, height: '100%', background: '#007bff' }} />
        </div>
      )}
    </div>
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Native FluidSynth bindings (fluidnode) | WebAssembly FluidSynth (js-synthesizer) | 2019-2020 | No system dependencies, easier deployment, cross-platform |
| html2canvas for PDF | svg2pdf.js for vector PDF | 2020+ | Higher quality PDFs, smaller file sizes, text searchability |
| MIDI.js for playback | @tonejs/midi for data | 2018+ | Better MIDI file I/O, separation of concerns (parsing vs playback) |
| VexFlow 3.x (CoffeeScript) | VexFlow 5.x (TypeScript) | 2025 | Type safety, modern build system, improved API |

**Deprecated/outdated:**
- **MIDI.js**: Outdated, poor MIDI file export, use @tonejs/midi instead
- **jsPDF html plugin**: Poor quality for music notation, use svg2pdf.js
- **RaphaelJS for VexFlow**: VexFlow 5.x has native SVG support

## Open Questions

Things that couldn't be fully resolved:

1. **Salamander Grand Piano Soundfont Exact File**
   - What we know: SalamanderC5-Lite (24.5MB, 7 velocity layers) is recommended version
   - What's unclear: Exact download URL for production use, license verification for commercial deployment
   - Recommendation: Download from https://musical-artifacts.com/artifacts/483 and verify Creative Commons license terms

2. **js-synthesizer Render Performance**
   - What we know: js-synthesizer uses WebAssembly FluidSynth, supports Node.js since v1.11.0
   - What's unclear: Actual rendering speed benchmarks (how long for 3-minute composition?), memory usage patterns
   - Recommendation: Run benchmarks during implementation, consider job queue if rendering >10 seconds

3. **React Native PDF Export Support**
   - What we know: svg2pdf.js is browser-only, project has React Native mobile app
   - What's unclear: How to generate PDFs in React Native environment (no browser DOM)
   - Recommendation: For mobile, send VexFlow SVG to server endpoint that generates PDF using Node.js version of svg2pdf.js or alternative library

4. **MIDI Export Audio Settings (Reverb, Pan)**
   - What we know: @tonejs/midi supports control changes (CC), can include pedal events
   - What's unclear: Whether to include reverb/pan settings in MIDI export for v1 (piano-only)
   - Recommendation: Defer to future phase when multi-instrument support added; keep v1 simple (notes + pedal only)

## Sources

### Primary (HIGH confidence)
- [@tonejs/midi GitHub](https://github.com/Tonejs/Midi) - API documentation and examples
- [VexFlow GitHub](https://github.com/vexflow/vexflow) - v5.0.0 official repository
- [svg2pdf.js GitHub](https://github.com/yWorks/svg2pdf.js) - v2.7.0 documentation
- [js-synthesizer GitHub](https://github.com/jet2jet/js-synthesizer) - Node.js WASM FluidSynth
- [fluent-ffmpeg GitHub](https://github.com/fluent-ffmpeg/node-fluent-ffmpeg) - FFmpeg wrapper

### Secondary (MEDIUM confidence)
- [OSMD PDF Export Wiki](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/wiki/Exporting-PNG,-SVG-and-PDF) - PDF export patterns
- [MuseScore Salamander Soundfont Discussion](https://musescore.org/en/node/240261) - Soundfont quality verification
- [Fetch Progress Tutorial](https://javascript.info/fetch-progress) - Browser download progress pattern
- [Express Audio Streaming Article](https://medium.com/@richard534/uploading-streaming-audio-using-nodejs-express-mongodb-gridfs-b031a0bcb20f) - Range request handling

### Tertiary (LOW confidence - needs validation)
- WebSearch: FluidSynth rendering discussion about server daemon pattern
- WebSearch: MIDI export pitfalls (Track 0 rules) - verify against MIDI spec
- WebSearch: React file download progress implementations - pattern seems sound but validate browser compatibility

## Metadata

**Confidence breakdown:**
- Standard stack: MEDIUM - Libraries verified via official repos, versions confirmed, but js-synthesizer Node.js rendering not tested in this project yet
- Architecture: MEDIUM - Patterns sourced from official docs and verified articles, but some integration details (React Native PDF) need exploration
- Pitfalls: MEDIUM - Based on community sources and official issue trackers, but should validate during implementation

**Research date:** 2026-01-31
**Valid until:** 2026-03-01 (30 days - stable domain, slow-moving libraries)
