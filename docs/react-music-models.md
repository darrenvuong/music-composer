# Music Data Models

## Overview

Core types in `packages/types/src/music/`. Hierarchical structure: Composition → Track → Part → Voice → Measure → NoteElement.

## Type Hierarchy

```
Composition
├── tracks: Track[]
│   ├── parts: Part[]
│   │   ├── voices: Voice[]
│   │   │   ├── measures: Measure[]
│   │   │   │   ├── elements: MeasureElement[]
│   │   │   │   │   ├── Note { pitch, duration, velocity?, dynamic?, articulations? }
│   │   │   │   │   ├── Rest { duration, dynamic? }
│   │   │   │   │   ├── Chord { notes[], duration, velocity?, dynamic?, articulations? }
│   │   │   │   │   └── Tuplet { elements[], ratio }
```

## Core Types

| Type | Fields | Purpose |
|------|--------|---------|
| `Pitch` | step, octave, alter | Note pitch (C4, F#5) |
| `Duration` | numerator, denominator | Rhythmic value as fraction |
| `Dynamic` | pp/p/mp/mf/f/ff/fff | Loudness marking |
| `ArticulationType` | staccato/accent/tenuto/marcato/fermata | Expression |
| `TimeSignature` | numerator, denominator | Meter |
| `KeySignature` | fifths, mode | Key (circle of fifths) |

## What We Capture

| Feature | Status | Notes |
|---------|--------|-------|
| Pitch | ✅ | Full chromatic range, double sharps/flats |
| Duration | ✅ | All standard values + dotted + tuplets |
| Chords | ✅ | Multiple pitches, shared duration |
| Velocity | ✅ | MIDI 0-127, per-note loudness |
| Dynamics | ✅ | Visual markings (pp-fff) |
| Articulations | ✅ | staccato, accent, tenuto, marcato, fermata |
| Time signatures | ✅ | Any numerator/denominator |
| Key signatures | ✅ | All major/minor keys |
| Ties | ✅ | tieStart/tieEnd flags |
| Tuplets | ✅ | Any ratio (triplets, etc.) |
| Multiple voices | ✅ | Per-staff polyphony |
| Multiple tracks | ✅ | Multi-instrument scores |

## What We DON'T Capture

| Feature | Gap | Impact |
|---------|-----|--------|
| Sustain pedal | No pedal events | Piano "wash" effect lost |
| Expression curves | No CC automation | No smooth crescendos |
| Tempo changes | Single tempo value | No rubato/accel/rit |
| Pitch bend | Not in model | No glissando/portamento |
| Note-level timing | Quantized to grid | No "humanization" |
| Grace notes | Not supported | Ornaments missing |
| Trills/ornaments | Not supported | Baroque ornamentation |
| Lyrics | Not in model | Vocal music limited |
| Fingerings | Not in model | Pedagogical use |
| Slurs/phrasing | Not in model | Legato groupings |
| Ottava marks | Not in model | 8va/8vb transposition |
| Repeats/codas | Not in model | Form structure |
| Multiple clefs | Treble only currently | Bass clef rendering needed |

## MIDI Import Gaps

When importing from MIDI, these are commonly lost:

1. **Velocity variation** - Many MIDI files have flat velocity (all notes same)
2. **Pedal data** - CC64 messages often stripped
3. **Expression** - CC7/CC11 not captured
4. **Program changes** - Instrument switching not mapped
5. **Tempo maps** - Multiple tempo changes flattened

## Future Considerations

Priority additions for richer music capture:
1. Pedal marks (`pedalDown`, `pedalUp` on measures)
2. Tempo changes (`tempoChange` events)
3. Slurs/phrase marks (grouping structure)
4. Grace notes (separate element type)
5. Multiple clefs per staff
