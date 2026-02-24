# Instrument Sources

Where every audio asset comes from — for re-downloading, re-uploading, and license compliance.

## Frontend Sources

Frontend instruments are browser-optimized (OGG) and served from R2.
All loaded via the [smplr](https://github.com/danigb/smplr) library.

| R2 Path | Library | Original Source | License | Notes |
|---|---|---|---|---|
| `soundfonts/` | GM Soundfonts (128 instruments) | [smpldsnds](https://smpldsnds.github.io) pre-rendered OGG, derived from [gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) which uses [FluidR3_GM.sf2](https://github.com/musescore/MuseScore/tree/master/share/sound) | MIT (FluidR3) | Pre-rendered to JS+OGG per-instrument files. Loaded via smplr `Soundfont` class. |
| `splendid-grand-piano/` | SplendidGrandPiano | AKAI samples, bundled with smplr. [smplr docs](https://github.com/danigb/smplr#splendidgrandpiano) | Public Domain | High-quality piano with velocity layers. Loaded via smplr `SplendidGrandPiano` class. |
| `vcsl/` | VCSL (11 instruments) | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios | CC0 | OGG samples + SFZ. Loaded via smplr `Versilian` class. See VCSL paths below. |

**Frontend VCSL SFZ paths** (under `R2_VCSL_URL`, mapped in `VCSL_MAP` in `instrumentLoader.ts`):

| Instrument | VCSL Path |
|---|---|
| timpani | `Membranophones/Struck Membranophones/Timpani 1 - Hit` |
| xylophone | `Idiophones/Struck Idiophones/Xylophone - Hard Mallets` |
| glockenspiel | `Idiophones/Struck Idiophones/Glockenspiel` |
| vibraphone | `Idiophones/Struck Idiophones/Vibraphone - Hard Mallets` |
| marimba | `Idiophones/Struck Idiophones/Marimba` |
| tubular-bells | `Idiophones/Struck Idiophones/Tubular Bells 1` |
| harp | `Chordophones/Composite Chordophones/Concert Harp` |
| tenor-saxophone | `Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato` |
| recorder | `Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - Sustain` |
| harpsichord | `Chordophones/Zithers/Harpsichord, Italian` |
| pipe-organ | `Aerophones/Edge-blown Aerophones/Pipe Organ - Loud` |
| `drum-machines/` | TR-808 Drum Machine | Bundled with smplr. [smplr docs](https://github.com/danigb/smplr#drummachine) | Unknown (smplr bundled) | Loaded via smplr `DrumMachine` class. |

**Frontend URL constants**: `packages/audio-bridge/src/audioConfig.ts` (`R2_SOUNDFONT_URL`, `R2_PIANO_URL`, `R2_VCSL_URL`, `R2_DRUM_MACHINE_URL`)

---

## Backend Sources

Backend instruments are full-quality WAV/FLAC+SFZ for offline rendering with sfizz.
Stored under `backend-instruments/` on R2 as tar.gz archives.
Managed via `apps/backend/instruments.json` manifest + `scripts/download-instruments.ts`.

### Source Libraries

| ID | Library | License | URL |
|---|---|---|---|
| SAL | Salamander Grand Piano V3 | CC-BY-3.0 | https://sfzinstruments.github.io/pianos/salamander/ |
| VPO | Virtual Playing Orchestra 3.2.4 | Free/royalty-free | https://virtualplaying.com/virtual-playing-orchestra/ |
| VCSL | Versilian Community Sample Library | CC0 | https://github.com/sgossner/VCSL |
| FP | FreePats | CC0 (mostly) | https://freepats.zenvoid.org/ and https://github.com/freepats |
| KR | Karoryfer Samples | CC0 | https://shop.karoryfer.com/pages/free-samples |
| MTG | MTG SoloSax | CC-BY-4.0 | https://github.com/sfzinstruments/MTG.SoloSax |
| DGM | Discord SFZ GM Bank | CC0/CC-BY | https://github.com/sfzinstruments/Discord-SFZ-GM-Bank |
| SGU | Standard Guitar (Unreal) | Free | https://sfzinstruments.github.io/guitars/standard_guitar/ |
| JSD | jSteelDrum1 | Free | https://github.com/sfzinstruments/jlearman.SteelDrum |
| HO | HamOrg Lite | Free | https://musical-artifacts.com/artifacts/410 |

### GM 0-7: Piano

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 0 | piano | **SAL** | Already on R2. 48kHz 24-bit, 16 velocity layers. |
| 1 | bright-piano | DGM | |
| 2 | electric-grand-piano | DGM | |
| 3 | honky-tonk-piano | **FP** | Real Francis Bacon player piano, CC0 |
| 4 | electric-piano-1 | **FP** | FM Piano 1, CC0 |
| 5 | electric-piano-2 | **FP** | FM Piano 2, CC0 |
| 6 | harpsichord | **VCSL** | Multi-velocity, round-robin |
| 7 | clavinet | DGM | |

### GM 8-15: Chromatic Percussion

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 8 | celesta | **VPO** | |
| 9 | glockenspiel | **VCSL** | Multi-velocity |
| 10 | music-box | DGM | |
| 11 | vibraphone | **VCSL** | Multi-velocity |
| 12 | marimba | **VCSL** | Multi-velocity |
| 13 | xylophone | **VCSL** | Multi-velocity |
| 14 | tubular-bells | **VCSL** | Multi-velocity. Also from FreePats. |
| 15 | dulcimer | DGM | |

### GM 16-23: Organ

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 16 | drawbar-organ | **HO** | Real tonewheel organ. Alt: FreePats Electric Organ (CC0). |
| 17 | percussive-organ | DGM | |
| 18 | rock-organ | DGM | |
| 19 | pipe-organ | **VCSL** | Multi-velocity, round-robin |
| 20 | reed-organ | DGM | |
| 21 | accordion | **FP** | button-accordion-HN, CC0 |
| 22 | harmonica | DGM | VCSL also has harmonica (CC0). |
| 23 | tango-accordion | **FP** | button-accordion-HN, CC0 |

### GM 24-31: Guitar

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 24 | acoustic-guitar-nylon | **FP** | spanish-classical-guitar, CC0 |
| 25 | acoustic-guitar-steel | DGM | No dedicated SFZ source available |
| 26 | electric-guitar-jazz | **FP** | e-guitar-FSBS-jazz |
| 27 | electric-guitar-clean | **FP** | e-guitar-FSBS-clean |
| 28 | electric-guitar-muted | **SGU** | 715 MB, multi-articulation. Alt: DGM. |
| 29 | overdriven-guitar | **FP** | e-guitar-FSBS-dist1 |
| 30 | distortion-guitar | **FP** | e-guitar-FSBS-dist2 |
| 31 | guitar-harmonics | DGM | SGU also has harmonics articulation. |

### GM 32-39: Bass

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 32 | acoustic-bass | **KR** | Meatbass, CC0, 24-bit, 1958 Otto Rubner double bass |
| 33 | electric-bass | **FP** | electric-bass-YR, CC0 |
| 34 | electric-bass-pick | DGM | |
| 35 | fretless-bass | DGM | |
| 36 | slap-bass-1 | DGM | |
| 37 | slap-bass-2 | DGM | |
| 38 | synth-bass-1 | **FP** | synth-bass-1, CC0 |
| 39 | synth-bass-2 | **FP** | synth-bass-2, CC0 |

### GM 40-47: Strings

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 40 | violin | **VPO** | Solo + Section, 6 articulations |
| 41 | viola | **VPO** | Solo + Section, 6 articulations |
| 42 | cello | **VPO** | Solo + Section, 6 articulations |
| 43 | contrabass | **VPO** | Solo + Section, 6 articulations |
| 44 | tremolo-strings | **VPO** | Tremolo articulation |
| 45 | pizzicato-strings | **VPO** | Pizzicato articulation |
| 46 | harp | **VCSL** | Multi-velocity. Also in VPO. |
| 47 | timpani | **VCSL** | 3 velocity layers, 2 round-robin, 5 drums |

### GM 48-55: Ensemble

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 48 | string-ensemble-1 | **VPO** | Section strings |
| 49 | string-ensemble-2 | **VPO** | Section strings (alternate) |
| 50 | synth-strings-1 | **FP** | synth-strings-1, CC0 |
| 51 | synth-strings-2 | **FP** | synth-strings-2, CC0 |
| 52 | choir-aahs | **VPO** | Choir |
| 53 | voice-oohs | DGM | |
| 54 | synth-choir | **FP** | synth-pad-choir, CC0 |
| 55 | orchestra-hit | DGM | |

### GM 56-63: Brass

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 56 | trumpet | **VPO** | Solo + Section, 4 articulations + DXF |
| 57 | trombone | **VPO** | Solo + Section, 4 articulations + DXF |
| 58 | tuba | **VPO** | Solo, 4 articulations |
| 59 | muted-trumpet | **VPO** | DXF articulation |
| 60 | french-horn | **VPO** | Solo + Section, 4 articulations + DXF |
| 61 | brass-section | **VPO** | Section brass |
| 62 | synth-brass-1 | **FP** | synth-brass-1, CC0 |
| 63 | synth-brass-2 | **FP** | synth-brass-2, CC0 |

### GM 64-71: Reed

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 64 | soprano-sax | **MTG** | CC-BY-4.0, 24-bit 48kHz |
| 65 | alto-saxophone | **KR** | Weresax, CC0, 24-bit. Alt: MTG SoloSax. |
| 66 | tenor-saxophone | **VCSL** | Multi-velocity, round-robin |
| 67 | baritone-sax | **KR** | Bear Sax, CC0. Alt: MTG SoloSax. |
| 68 | oboe | **VPO** | Solo + Section |
| 69 | english-horn | **VPO** | Solo |
| 70 | bassoon | **VPO** | Solo + Section |
| 71 | clarinet | **VPO** | Solo + Section |

### GM 72-79: Pipe

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 72 | piccolo | **VPO** | Solo |
| 73 | flute | **VPO** | Solo + Section |
| 74 | recorder | **VCSL** | Multi-velocity, round-robin |
| 75 | pan-flute | DGM | |
| 76 | blown-bottle | DGM | |
| 77 | shakuhachi | DGM | |
| 78 | whistle | DGM | |
| 79 | ocarina | **FP** | ocarina1, CC0 |

### GM 80-87: Synth Lead

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 80 | lead-square | **FP** | synth-square, CC0 |
| 81 | lead-sawtooth | DGM | |
| 82 | lead-calliope | **FP** | synth-calliope, CC0 |
| 83 | lead-chiff | DGM | |
| 84 | lead-charang | DGM | |
| 85 | lead-voice | DGM | |
| 86 | lead-fifths | **FP** | synth-fifths, CC0 |
| 87 | lead-bass-lead | **FP** | synth-bass-lead, CC0 |

### GM 88-95: Synth Pad

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 88 | pad-new-age | **FP** | new-age, CC0 |
| 89 | pad-warm | DGM | |
| 90 | pad-polysynth | DGM | |
| 91 | pad-choir | **FP** | synth-pad-choir, CC0 |
| 92 | pad-bowed | **FP** | synth-pad-bowed, CC0 |
| 93 | pad-metallic | DGM | |
| 94 | pad-halo | DGM | |
| 95 | pad-sweep | **FP** | sweep-pad, CC0 |

### GM 96-103: Synth Effects

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 96 | fx-rain | DGM | |
| 97 | fx-soundtrack | **FP** | synth-soundtrack, CC0 |
| 98 | fx-crystal | **FP** | synth-crystal, CC0 |
| 99 | fx-atmosphere | DGM | |
| 100 | fx-brightness | DGM | |
| 101 | fx-goblins | **FP** | synth-goblins, CC0 |
| 102 | fx-echoes | DGM | |
| 103 | fx-sci-fi | **FP** | synth-scifi, CC0 |

### GM 104-111: Ethnic

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 104 | sitar | DGM | |
| 105 | banjo | DGM | Alt: Flame Studios 5-string Banjo (GPL-3.0+). |
| 106 | shamisen | DGM | |
| 107 | koto | DGM | |
| 108 | kalimba | DGM | No FreePats repo exists for kalimba |
| 109 | bagpipe | **FP** | CC0 |
| 110 | fiddle | **VPO** | Use VPO violin |
| 111 | shanai | DGM | |

### GM 112-119: Percussive

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 112 | tinkle-bell | DGM | |
| 113 | agogo | DGM | |
| 114 | steel-drums | **JSD** | 5 velocity layers, 44 MB |
| 115 | woodblock | DGM | |
| 116 | taiko-drum | DGM | |
| 117 | melodic-tom | DGM | |
| 118 | synth-drum | **FP** | synthesizer-percussion |
| 119 | reverse-cymbal | DGM | |

### GM 120-127: Sound Effects

| GM | Frontend ID | Source | Notes |
|---|---|---|---|
| 120 | guitar-fret-noise | DGM | |
| 121 | breath-noise | DGM | |
| 122 | seashore | DGM | |
| 123 | bird-tweet | DGM | |
| 124 | telephone-ring | DGM | |
| 125 | helicopter | DGM | |
| 126 | applause | DGM | |
| 127 | gunshot | DGM | |

### Backend Coverage Summary

| Source | Count | Instruments |
|---|---|---|
| Salamander (SAL) | 1 | piano |
| Virtual Playing Orchestra (VPO) | 21 | orchestral strings, brass, woodwinds, celesta, choir, ensembles, fiddle |
| VCSL originals (VCSL) | 11 | harpsichord, pipe-organ, timpani, xylo, glock, vibes, marimba, bells, harp, tenor-sax, recorder |
| FreePats (FP) | 26 | guitars, synths, e-pianos, accordion, bass, ocarina, bagpipe, etc. |
| Karoryfer (KR) | 3 | acoustic-bass, alto-sax, baritone-sax |
| MTG SoloSax (MTG) | 1 | soprano-sax |
| Standard Guitar (SGU) | 1 | electric-guitar-muted |
| jSteelDrum (JSD) | 1 | steel-drums |
| HamOrg (HO) | 1 | drawbar-organ |
| Discord GM Bank (DGM) | 62 | everything else (baseline for synths, ethnic, FX, niche) |
| **TOTAL** | **128** | **All GM programs covered** |

### Estimated Backend Storage

All under `backend-instruments/` on R2. Packaged as tar.gz (split if >300 MiB).

| Library | Estimated Size |
|---|---|
| Salamander | 708 MiB (already on R2) |
| VPO | ~618 MB |
| VCSL originals (WAV, 11 instruments) | ~500 MB |
| FreePats collection | ~300 MB |
| Karoryfer (Meatbass + Weresax + Bear Sax) | ~700 MB |
| MTG SoloSax | ~200 MB |
| Standard Guitar (Unreal) | ~715 MB |
| Discord GM Bank (60 instruments) | ~500 MB |
| Misc (HamOrg, jSteelDrum) | ~50 MB |
| **Total** | **~4.3 GB** |
