/**
 * Backend instrument-to-SFZ mapping for sfizz rendering.
 *
 * Maps all 128 GM instrument IDs (plus drum-kit) to their SFZ file paths
 * within the soundfonts directory. Each instrument is backed by one of 10
 * source libraries (Salamander, VPO, VCSL, FreePats, Karoryfer, MTG,
 * Discord GM Bank, Standard Guitar, jSteelDrum, HamOrg).
 *
 * SFZ paths are provisional -- verify against actual extracted library
 * contents before first use. Paths will be finalized when libraries are
 * packaged and uploaded to R2.
 */

import * as path from 'path';
import { getBackendInstrumentGain } from './audioConfig';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BackendInstrumentMapping {
  /** Path to .sfz file relative to the soundfonts directory */
  sfzRelativePath: string;
  /** Source library ID (matches manifest entry in instruments.json) */
  library: string;
  /** Gain multiplier for level normalization */
  gain: number;
}

// ---------------------------------------------------------------------------
// Instrument Map
// ---------------------------------------------------------------------------

export const BACKEND_INSTRUMENT_MAP: Record<string, BackendInstrumentMapping> = {
  // -------------------------------------------------------------------------
  // GM 0-7: Piano
  // -------------------------------------------------------------------------

  // GM 0: Piano -- Salamander (already on R2, verified)
  'piano': {
    sfzRelativePath: 'SalamanderGrandPiano-SFZ+FLAC-V3+20200602/SalamanderGrandPiano-V3+20200602.sfz',
    library: 'salamander',
    gain: getBackendInstrumentGain('piano'),
  },
  // GM 1: Bright Piano -- Discord GM Bank
  'bright-piano': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/002-Bright Acoustic Piano.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('bright-piano'),
  },
  // GM 2: Electric Grand Piano -- Discord GM Bank
  'electric-grand-piano': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/003-Electric Grand Piano.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('electric-grand-piano'),
  },
  // GM 3: Honky-Tonk Piano -- FreePats
  'honky-tonk-piano': {
    sfzRelativePath: 'freepats/honky-tonk-piano/PianoFB 20200401.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('honky-tonk-piano'),
  },
  // GM 4: Electric Piano 1 -- FreePats
  'electric-piano-1': {
    sfzRelativePath: 'freepats/fm-piano1/FM-Piano1 20190916.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-piano-1'),
  },
  // GM 5: Electric Piano 2 -- FreePats
  'electric-piano-2': {
    sfzRelativePath: 'freepats/fm-piano2/FM-Piano2 20161112.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-piano-2'),
  },
  // GM 6: Harpsichord -- VCSL
  'harpsichord': {
    sfzRelativePath: 'vcsl/Chordophones/Zithers/Harpsichord, Italian.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('harpsichord'),
  },
  // GM 7: Clavinet -- Discord GM Bank
  'clavinet': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/008-Clavinet.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('clavinet'),
  },

  // -------------------------------------------------------------------------
  // GM 8-15: Chromatic Percussion
  // -------------------------------------------------------------------------

  // GM 8: Celesta -- VPO
  'celesta': {
    sfzRelativePath: 'vpo/Keys/celesta.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('celesta'),
  },
  // GM 9: Glockenspiel -- VCSL
  'glockenspiel': {
    sfzRelativePath: 'vcsl/Idiophones/Struck Idiophones/Glockenspiel.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('glockenspiel'),
  },
  // GM 10: Music Box -- Discord GM Bank
  'music-box': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/011-Music Box.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('music-box'),
  },
  // GM 11: Vibraphone -- VCSL
  'vibraphone': {
    sfzRelativePath: 'vcsl/Idiophones/Struck Idiophones/Vibraphone - Hard Mallets.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('vibraphone'),
  },
  // GM 12: Marimba -- VCSL
  'marimba': {
    sfzRelativePath: 'vcsl/Idiophones/Struck Idiophones/Marimba.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('marimba'),
  },
  // GM 13: Xylophone -- VCSL
  'xylophone': {
    sfzRelativePath: 'vcsl/Idiophones/Struck Idiophones/Xylophone - Hard Mallets.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('xylophone'),
  },
  // GM 14: Tubular Bells -- VCSL
  'tubular-bells': {
    sfzRelativePath: 'vcsl/Idiophones/Struck Idiophones/Tubular Bells 1.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('tubular-bells'),
  },
  // GM 15: Dulcimer -- Discord GM Bank
  'dulcimer': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/016-Dulcimer.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('dulcimer'),
  },

  // -------------------------------------------------------------------------
  // GM 16-23: Organ
  // -------------------------------------------------------------------------

  // GM 16: Drawbar Organ -- HamOrg
  'drawbar-organ': {
    sfzRelativePath: 'hamorg/HamOrg_Lite.sfz',
    library: 'hamorg',
    gain: getBackendInstrumentGain('drawbar-organ'),
  },
  // GM 17: Percussive Organ -- Discord GM Bank
  'percussive-organ': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/018-Percussive Organ.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('percussive-organ'),
  },
  // GM 18: Rock Organ -- Discord GM Bank
  'rock-organ': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/019-Rock Organ.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('rock-organ'),
  },
  // GM 19: Pipe Organ -- VCSL
  'pipe-organ': {
    sfzRelativePath: 'vcsl/Aerophones/Edge-blown Aerophones/Pipe Organ - Loud.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('pipe-organ'),
  },
  // GM 20: Reed Organ -- Discord GM Bank
  'reed-organ': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/021-Reed Organ.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('reed-organ'),
  },
  // GM 21: Accordion -- FreePats
  'accordion': {
    sfzRelativePath: 'freepats/accordion/PRESET Button Accordion HN tuned.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('accordion'),
  },
  // GM 22: Harmonica -- Discord GM Bank
  'harmonica': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/023-Harmonica.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('harmonica'),
  },
  // GM 23: Tango Accordion -- FreePats
  'tango-accordion': {
    sfzRelativePath: 'freepats/accordion/PRESET Button Accordion HN tuned.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('tango-accordion'),
  },

  // -------------------------------------------------------------------------
  // GM 24-31: Guitar
  // -------------------------------------------------------------------------

  // GM 24: Acoustic Guitar (Nylon) -- FreePats
  'acoustic-guitar-nylon': {
    sfzRelativePath: 'freepats/acoustic-guitar-nylon/SpanishClassicalGuitar-20190618.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('acoustic-guitar-nylon'),
  },
  // GM 25: Acoustic Guitar (Steel) -- Discord GM Bank
  'acoustic-guitar-steel': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/026-Acoustic Guitar (steel).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('acoustic-guitar-steel'),
  },
  // GM 26: Electric Guitar (Jazz) -- FreePats
  'electric-guitar-jazz': {
    sfzRelativePath: 'freepats/e-guitar-jazz/EGuitarFSBS-bridge-jazz-20220911.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-guitar-jazz'),
  },
  // GM 27: Electric Guitar (Clean) -- FreePats
  'electric-guitar-clean': {
    sfzRelativePath: 'freepats/e-guitar-clean/EGuitarFSBS-bridge-clean-20220911.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-guitar-clean'),
  },
  // GM 28: Electric Guitar (Muted) -- Standard Guitar
  'electric-guitar-muted': {
    sfzRelativePath: 'standard-guitar/Programs/01-Standard Guitar KSOP.sfz',
    library: 'standard-guitar',
    gain: getBackendInstrumentGain('electric-guitar-muted'),
  },
  // GM 29: Overdriven Guitar -- FreePats
  'overdriven-guitar': {
    sfzRelativePath: 'freepats/e-guitar-dist1/EGuitarFSBS-bridge-dist1-20220911.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('overdriven-guitar'),
  },
  // GM 30: Distortion Guitar -- FreePats
  'distortion-guitar': {
    sfzRelativePath: 'freepats/e-guitar-dist2/EGuitarFSBS-bridge-dist2-20220911.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('distortion-guitar'),
  },
  // GM 31: Guitar Harmonics -- Discord GM Bank
  'guitar-harmonics': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/032-Guitar Harmonics.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('guitar-harmonics'),
  },

  // -------------------------------------------------------------------------
  // GM 32-39: Bass
  // -------------------------------------------------------------------------

  // GM 32: Acoustic Bass -- Karoryfer (Meatbass)
  'acoustic-bass': {
    sfzRelativePath: 'karoryfer/meatbass/Programs/01_arco_modwheel.sfz',
    library: 'karoryfer',
    gain: getBackendInstrumentGain('acoustic-bass'),
  },
  // GM 33: Electric Bass (Finger) -- FreePats
  'electric-bass': {
    sfzRelativePath: 'freepats/electric-bass/FingerBassYR 20190930.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-bass'),
  },
  // GM 34: Electric Bass (Pick) -- Discord GM Bank
  'electric-bass-pick': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/035-Electric Bass (pick).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('electric-bass-pick'),
  },
  // GM 35: Fretless Bass -- Discord GM Bank
  'fretless-bass': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/036-Fretless Bass.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fretless-bass'),
  },
  // GM 36: Slap Bass 1 -- Discord GM Bank
  'slap-bass-1': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/037-Slap Bass 1.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('slap-bass-1'),
  },
  // GM 37: Slap Bass 2 -- Discord GM Bank
  'slap-bass-2': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/038-Slap Bass 2.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('slap-bass-2'),
  },
  // GM 38: Synth Bass 1 -- FreePats
  'synth-bass-1': {
    sfzRelativePath: 'freepats/synth-bass-1/SynthBass1 20190723.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-bass-1'),
  },
  // GM 39: Synth Bass 2 -- FreePats
  'synth-bass-2': {
    sfzRelativePath: 'freepats/synth-bass-2/SynthBass2 20210405.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-bass-2'),
  },

  // -------------------------------------------------------------------------
  // GM 40-47: Strings
  // -------------------------------------------------------------------------

  // GM 40: Violin -- VPO
  'violin': {
    sfzRelativePath: 'vpo/Strings/1st-violin-SOLO-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('violin'),
  },
  // GM 41: Viola -- VPO
  'viola': {
    sfzRelativePath: 'vpo/Strings/viola-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('viola'),
  },
  // GM 42: Cello -- VPO
  'cello': {
    sfzRelativePath: 'vpo/Strings/cello-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('cello'),
  },
  // GM 43: Contrabass -- VPO
  'contrabass': {
    sfzRelativePath: 'vpo/Strings/bass-SOLO-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('contrabass'),
  },
  // GM 44: Tremolo Strings -- VPO
  'tremolo-strings': {
    sfzRelativePath: 'vpo/Strings/all-strings-SEC-tremolo.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('tremolo-strings'),
  },
  // GM 45: Pizzicato Strings -- VPO
  'pizzicato-strings': {
    sfzRelativePath: 'vpo/Strings/all-strings-SEC-pizzicato.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('pizzicato-strings'),
  },
  // GM 46: Harp -- VCSL
  'harp': {
    sfzRelativePath: 'vcsl/Chordophones/Composite Chordophones/Concert Harp.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('harp'),
  },
  // GM 47: Timpani -- VCSL
  'timpani': {
    sfzRelativePath: 'vcsl/Membranophones/Struck Membranophones/Timpani 1 - Hit.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('timpani'),
  },

  // -------------------------------------------------------------------------
  // GM 48-55: Ensemble
  // -------------------------------------------------------------------------

  // GM 48: String Ensemble 1 -- VPO
  'string-ensemble-1': {
    sfzRelativePath: 'vpo/Strings/all-strings-SEC-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('string-ensemble-1'),
  },
  // GM 49: String Ensemble 2 -- VPO
  'string-ensemble-2': {
    sfzRelativePath: 'vpo/Strings/all-strings-SOLO-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('string-ensemble-2'),
  },
  // GM 50: Synth Strings 1 -- FreePats
  'synth-strings-1': {
    sfzRelativePath: 'freepats/synth-strings-1/SynthStrings1 20200528.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-strings-1'),
  },
  // GM 51: Synth Strings 2 -- FreePats
  'synth-strings-2': {
    sfzRelativePath: 'freepats/synth-strings-2/SynthStrings2 20200528.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-strings-2'),
  },
  // GM 52: Choir Aahs -- VPO
  'choir-aahs': {
    sfzRelativePath: 'vpo/Vocals/choir-MIXED-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('choir-aahs'),
  },
  // GM 53: Voice Oohs -- Discord GM Bank
  'voice-oohs': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/054-Voice Oohs.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('voice-oohs'),
  },
  // GM 54: Synth Choir -- FreePats
  'synth-choir': {
    sfzRelativePath: 'freepats/synth-choir/SynthPadChoir 20200516.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-choir'),
  },
  // GM 55: Orchestra Hit -- Discord GM Bank
  'orchestra-hit': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/056-Orchestra Hit.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('orchestra-hit'),
  },

  // -------------------------------------------------------------------------
  // GM 56-63: Brass
  // -------------------------------------------------------------------------

  // GM 56: Trumpet -- VPO
  'trumpet': {
    sfzRelativePath: 'vpo/Brass/trumpet-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('trumpet'),
  },
  // GM 57: Trombone -- VPO
  'trombone': {
    sfzRelativePath: 'vpo/Brass/trombone-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('trombone'),
  },
  // GM 58: Tuba -- VPO
  'tuba': {
    sfzRelativePath: 'vpo/Brass/tuba-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('tuba'),
  },
  // GM 59: Muted Trumpet -- VPO
  'muted-trumpet': {
    sfzRelativePath: 'vpo/Brass/trumpet-SOLO-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('muted-trumpet'),
  },
  // GM 60: French Horn -- VPO
  'french-horn': {
    sfzRelativePath: 'vpo/Brass/french-horn-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('french-horn'),
  },
  // GM 61: Brass Section -- VPO
  'brass-section': {
    sfzRelativePath: 'vpo/Brass/all-brass-SEC-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('brass-section'),
  },
  // GM 62: Synth Brass 1 -- FreePats
  'synth-brass-1': {
    sfzRelativePath: 'freepats/synth-brass-1/SynthBrass1 20210426.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-brass-1'),
  },
  // GM 63: Synth Brass 2 -- FreePats
  'synth-brass-2': {
    sfzRelativePath: 'freepats/synth-brass-2/SynthBrass2 20240610.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-brass-2'),
  },

  // -------------------------------------------------------------------------
  // GM 64-71: Reed
  // -------------------------------------------------------------------------

  // GM 64: Soprano Sax -- MTG SoloSax
  'soprano-sax': {
    sfzRelativePath: 'mtg-solosax/MTG Solo Saxophones/MTG Soprano Sax.sfz',
    library: 'mtg-solosax',
    gain: getBackendInstrumentGain('soprano-sax'),
  },
  // GM 65: Alto Saxophone -- Karoryfer (Weresax)
  'alto-saxophone': {
    sfzRelativePath: 'karoryfer/weresax/Programs/Sax.sfz',
    library: 'karoryfer',
    gain: getBackendInstrumentGain('alto-saxophone'),
  },
  // GM 66: Tenor Saxophone -- VCSL
  'tenor-saxophone': {
    sfzRelativePath: 'vcsl/Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('tenor-saxophone'),
  },
  // GM 67: Baritone Sax -- Karoryfer (Bear Sax)
  'baritone-sax': {
    sfzRelativePath: 'karoryfer/bear-sax/Programs/1-solo-mono.sfz',
    library: 'karoryfer',
    gain: getBackendInstrumentGain('baritone-sax'),
  },
  // GM 68: Oboe -- VPO
  'oboe': {
    sfzRelativePath: 'vpo/Woodwinds/oboe-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('oboe'),
  },
  // GM 69: English Horn -- VPO
  'english-horn': {
    sfzRelativePath: 'vpo/Woodwinds/english-horn-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('english-horn'),
  },
  // GM 70: Bassoon -- VPO
  'bassoon': {
    sfzRelativePath: 'vpo/Woodwinds/bassoon-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('bassoon'),
  },
  // GM 71: Clarinet -- VPO
  'clarinet': {
    sfzRelativePath: 'vpo/Woodwinds/clarinet-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('clarinet'),
  },

  // -------------------------------------------------------------------------
  // GM 72-79: Pipe
  // -------------------------------------------------------------------------

  // GM 72: Piccolo -- VPO
  'piccolo': {
    sfzRelativePath: 'vpo/Woodwinds/piccolo-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('piccolo'),
  },
  // GM 73: Flute -- VPO
  'flute': {
    sfzRelativePath: 'vpo/Woodwinds/flute-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('flute'),
  },
  // GM 74: Recorder -- VCSL
  'recorder': {
    sfzRelativePath: 'vcsl/Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - Sustain.sfz',
    library: 'vcsl',
    gain: getBackendInstrumentGain('recorder'),
  },
  // GM 75: Pan Flute -- Discord GM Bank
  'pan-flute': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/076-Pan Flute.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pan-flute'),
  },
  // GM 76: Blown Bottle -- Discord GM Bank
  'blown-bottle': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/077-Blown bottle.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('blown-bottle'),
  },
  // GM 77: Shakuhachi -- Discord GM Bank
  'shakuhachi': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/078-Shakuhachi.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shakuhachi'),
  },
  // GM 78: Whistle -- Discord GM Bank
  'whistle': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/079-Whistle.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('whistle'),
  },
  // GM 79: Ocarina -- FreePats
  'ocarina': {
    sfzRelativePath: 'freepats/ocarina/Ocarina 20241002.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('ocarina'),
  },

  // -------------------------------------------------------------------------
  // GM 80-87: Synth Lead
  // -------------------------------------------------------------------------

  // GM 80: Lead 1 (Square) -- FreePats
  'lead-square': {
    sfzRelativePath: 'freepats/lead-square/SynthSquare 20200512.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-square'),
  },
  // GM 81: Lead 2 (Sawtooth) -- Discord GM Bank
  'lead-sawtooth': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/082-Lead 2 (sawtooth).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-sawtooth'),
  },
  // GM 82: Lead 3 (Calliope) -- FreePats
  'lead-calliope': {
    sfzRelativePath: 'freepats/lead-calliope/SynthCalliope 20200512.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-calliope'),
  },
  // GM 83: Lead 4 (Chiff) -- Discord GM Bank
  'lead-chiff': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/084-Lead 4 (chiff).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-chiff'),
  },
  // GM 84: Lead 5 (Charang) -- Discord GM Bank
  'lead-charang': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/085-Lead 5 (charang).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-charang'),
  },
  // GM 85: Lead 6 (Voice) -- Discord GM Bank
  'lead-voice': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/086-Lead 6 (voice).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-voice'),
  },
  // GM 86: Lead 7 (Fifths) -- FreePats
  'lead-fifths': {
    sfzRelativePath: 'freepats/lead-fifths/SynthFifths 20200519.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-fifths'),
  },
  // GM 87: Lead 8 (Bass + Lead) -- FreePats
  'lead-bass-lead': {
    sfzRelativePath: 'freepats/lead-bass-lead/SynthBassLead 20200522.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-bass-lead'),
  },

  // -------------------------------------------------------------------------
  // GM 88-95: Synth Pad
  // -------------------------------------------------------------------------

  // GM 88: Pad 1 (New Age) -- FreePats
  'pad-new-age': {
    sfzRelativePath: 'freepats/pad-new-age/NewAge 20190730.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-new-age'),
  },
  // GM 89: Pad 2 (Warm) -- Discord GM Bank
  'pad-warm': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/090-Pad 2 (warm).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-warm'),
  },
  // GM 90: Pad 3 (Polysynth) -- Discord GM Bank
  'pad-polysynth': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/091-Pad 3 (polysynth).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-polysynth'),
  },
  // GM 91: Pad 4 (Choir) -- FreePats
  'pad-choir': {
    sfzRelativePath: 'freepats/pad-choir/SynthPadChoir 20200516.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-choir'),
  },
  // GM 92: Pad 5 (Bowed) -- FreePats
  'pad-bowed': {
    sfzRelativePath: 'freepats/pad-bowed/SynthPadBowed 20190719.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-bowed'),
  },
  // GM 93: Pad 6 (Metallic) -- Discord GM Bank
  'pad-metallic': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/094-Pad 6 (metallic).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-metallic'),
  },
  // GM 94: Pad 7 (Halo) -- Discord GM Bank
  'pad-halo': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/095-Pad 7 (halo).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-halo'),
  },
  // GM 95: Pad 8 (Sweep) -- FreePats
  'pad-sweep': {
    sfzRelativePath: 'freepats/pad-sweep/SweepPad 20190813.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-sweep'),
  },

  // -------------------------------------------------------------------------
  // GM 96-103: Synth Effects
  // -------------------------------------------------------------------------

  // GM 96: FX 1 (Rain) -- Discord GM Bank
  'fx-rain': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/097-FX 1 (rain).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-rain'),
  },
  // GM 97: FX 2 (Soundtrack) -- FreePats
  'fx-soundtrack': {
    sfzRelativePath: 'freepats/fx-soundtrack/SynthSoundtrack 20200521.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-soundtrack'),
  },
  // GM 98: FX 3 (Crystal) -- FreePats
  'fx-crystal': {
    sfzRelativePath: 'freepats/fx-crystal/SynthCrystal 20190812.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-crystal'),
  },
  // GM 99: FX 4 (Atmosphere) -- Discord GM Bank
  'fx-atmosphere': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/100-FX 4 (atmosphere).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-atmosphere'),
  },
  // GM 100: FX 5 (Brightness) -- Discord GM Bank
  'fx-brightness': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/101-FX 5 (brightness).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-brightness'),
  },
  // GM 101: FX 6 (Goblins) -- FreePats
  'fx-goblins': {
    sfzRelativePath: 'freepats/fx-goblins/SynthGoblins 20200612.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-goblins'),
  },
  // GM 102: FX 7 (Echoes) -- Discord GM Bank
  'fx-echoes': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/103-FX 7 (echoes).sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-echoes'),
  },
  // GM 103: FX 8 (Sci-Fi) -- FreePats
  'fx-sci-fi': {
    sfzRelativePath: 'freepats/fx-sci-fi/SynthSciFi 20200517.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-sci-fi'),
  },

  // -------------------------------------------------------------------------
  // GM 104-111: Ethnic
  // -------------------------------------------------------------------------

  // GM 104: Sitar -- Discord GM Bank
  'sitar': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/105-Sitar.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('sitar'),
  },
  // GM 105: Banjo -- Discord GM Bank
  'banjo': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/106-Banjo.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('banjo'),
  },
  // GM 106: Shamisen -- Discord GM Bank
  'shamisen': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/107-Shamisen.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shamisen'),
  },
  // GM 107: Koto -- Discord GM Bank
  'koto': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/108-Koto.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('koto'),
  },
  // GM 108: Kalimba -- Discord GM Bank
  'kalimba': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/109-Kalimba.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('kalimba'),
  },
  // GM 109: Bagpipe -- FreePats
  'bagpipe': {
    sfzRelativePath: 'freepats/bagpipe/Bagpipe-20221204.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('bagpipe'),
  },
  // GM 110: Fiddle -- VPO (uses violin)
  'fiddle': {
    sfzRelativePath: 'vpo/Strings/1st-violin-SOLO-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('fiddle'),
  },
  // GM 111: Shanai -- Discord GM Bank
  'shanai': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/112-Shanai.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shanai'),
  },

  // -------------------------------------------------------------------------
  // GM 112-119: Percussive
  // -------------------------------------------------------------------------

  // GM 112: Tinkle Bell -- Discord GM Bank
  'tinkle-bell': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/113-Tinkle Bell.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('tinkle-bell'),
  },
  // GM 113: Agogo -- Discord GM Bank
  'agogo': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/114-Agogo.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('agogo'),
  },
  // GM 114: Steel Drums -- jSteelDrum
  'steel-drums': {
    sfzRelativePath: 'jsteeldrum/_jSteelDrum-flac.sfz',
    library: 'jsteeldrum',
    gain: getBackendInstrumentGain('steel-drums'),
  },
  // GM 115: Woodblock -- Discord GM Bank
  'woodblock': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/116-Woodblock.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('woodblock'),
  },
  // GM 116: Taiko Drum -- Discord GM Bank
  'taiko-drum': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/117-Taiko Drum.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('taiko-drum'),
  },
  // GM 117: Melodic Tom -- Discord GM Bank
  'melodic-tom': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/118-Melodic Tom.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('melodic-tom'),
  },
  // GM 118: Synth Drum -- FreePats
  'synth-drum': {
    sfzRelativePath: 'freepats/synth-drum/SynthesizerPercussion-20220718.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-drum'),
  },
  // GM 119: Reverse Cymbal -- Discord GM Bank
  'reverse-cymbal': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/120-Reverse Cymbal.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('reverse-cymbal'),
  },

  // -------------------------------------------------------------------------
  // GM 120-127: Sound Effects
  // -------------------------------------------------------------------------

  // GM 120: Guitar Fret Noise -- Discord GM Bank
  'guitar-fret-noise': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/121-Guitar Fret Noise.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('guitar-fret-noise'),
  },
  // GM 121: Breath Noise -- Discord GM Bank
  'breath-noise': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/122-Breath Noise.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('breath-noise'),
  },
  // GM 122: Seashore -- Discord GM Bank
  'seashore': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/123-Seashore.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('seashore'),
  },
  // GM 123: Bird Tweet -- Discord GM Bank
  'bird-tweet': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/124-Bird Tweet.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('bird-tweet'),
  },
  // GM 124: Telephone Ring -- Discord GM Bank
  'telephone-ring': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/125-Telephone Ring.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('telephone-ring'),
  },
  // GM 125: Helicopter -- Discord GM Bank
  'helicopter': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/126-Helicopter.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('helicopter'),
  },
  // GM 126: Applause -- Discord GM Bank
  'applause': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/127-Applause.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('applause'),
  },
  // GM 127: Gunshot -- Discord GM Bank
  'gunshot': {
    sfzRelativePath: 'discord-gm/Discord GM/Melodic/128-Gunshot.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('gunshot'),
  },

  // -------------------------------------------------------------------------
  // Non-GM
  // -------------------------------------------------------------------------

  // Drum Kit -- Discord GM Bank percussion
  'drum-kit': {
    sfzRelativePath: 'discord-gm/Discord GM/Drums/001-Standard Kit.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('drum-kit'),
  },
};

// ---------------------------------------------------------------------------
// Lookup Functions
// ---------------------------------------------------------------------------

/**
 * Get the backend instrument mapping for an instrument ID.
 * Returns the mapping with SFZ path, library, and gain.
 * Unknown instruments default to piano.
 */
export function getBackendInstrumentMapping(instrumentId: string): BackendInstrumentMapping {
  const mapping = BACKEND_INSTRUMENT_MAP[instrumentId];
  if (!mapping) {
    console.warn(`[instrumentMapping] Unknown instrument "${instrumentId}", defaulting to piano`);
    return BACKEND_INSTRUMENT_MAP['piano'];
  }
  return mapping;
}

/**
 * Resolve the full SFZ path for an instrument within the soundfonts directory.
 */
export function resolveInstrumentSfzPath(instrumentId: string, soundfontsDir: string): string {
  const mapping = getBackendInstrumentMapping(instrumentId);
  return path.join(soundfontsDir, mapping.sfzRelativePath);
}

/**
 * Get the set of unique library IDs required by a list of instrument IDs.
 * Useful for checking which libraries need to be downloaded.
 */
export function getRequiredLibraries(instrumentIds: string[]): Set<string> {
  const libraries = new Set<string>();
  for (const id of instrumentIds) {
    libraries.add(getBackendInstrumentMapping(id).library);
  }
  return libraries;
}
