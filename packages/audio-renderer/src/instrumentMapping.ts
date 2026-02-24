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
    sfzRelativePath: 'discord-gm/001-bright-piano.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('bright-piano'),
  },
  // GM 2: Electric Grand Piano -- Discord GM Bank
  'electric-grand-piano': {
    sfzRelativePath: 'discord-gm/002-electric-grand-piano.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('electric-grand-piano'),
  },
  // GM 3: Honky-Tonk Piano -- FreePats
  'honky-tonk-piano': {
    sfzRelativePath: 'freepats/honky-tonk-piano/honky-tonk-piano.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('honky-tonk-piano'),
  },
  // GM 4: Electric Piano 1 -- FreePats
  'electric-piano-1': {
    sfzRelativePath: 'freepats/fm-piano-1/fm-piano-1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-piano-1'),
  },
  // GM 5: Electric Piano 2 -- FreePats
  'electric-piano-2': {
    sfzRelativePath: 'freepats/fm-piano-2/fm-piano-2.sfz',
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
    sfzRelativePath: 'discord-gm/007-clavinet.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('clavinet'),
  },

  // -------------------------------------------------------------------------
  // GM 8-15: Chromatic Percussion
  // -------------------------------------------------------------------------

  // GM 8: Celesta -- VPO
  'celesta': {
    sfzRelativePath: 'vpo/Keys/celesta-sustain.sfz',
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
    sfzRelativePath: 'discord-gm/010-music-box.sfz',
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
    sfzRelativePath: 'discord-gm/015-dulcimer.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('dulcimer'),
  },

  // -------------------------------------------------------------------------
  // GM 16-23: Organ
  // -------------------------------------------------------------------------

  // GM 16: Drawbar Organ -- HamOrg
  'drawbar-organ': {
    sfzRelativePath: 'hamorg/HamOrg.sfz',
    library: 'hamorg',
    gain: getBackendInstrumentGain('drawbar-organ'),
  },
  // GM 17: Percussive Organ -- Discord GM Bank
  'percussive-organ': {
    sfzRelativePath: 'discord-gm/017-percussive-organ.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('percussive-organ'),
  },
  // GM 18: Rock Organ -- Discord GM Bank
  'rock-organ': {
    sfzRelativePath: 'discord-gm/018-rock-organ.sfz',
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
    sfzRelativePath: 'discord-gm/020-reed-organ.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('reed-organ'),
  },
  // GM 21: Accordion -- FreePats
  'accordion': {
    sfzRelativePath: 'freepats/button-accordion-HN/button-accordion-HN.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('accordion'),
  },
  // GM 22: Harmonica -- Discord GM Bank
  'harmonica': {
    sfzRelativePath: 'discord-gm/022-harmonica.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('harmonica'),
  },
  // GM 23: Tango Accordion -- FreePats
  'tango-accordion': {
    sfzRelativePath: 'freepats/button-accordion-HN/button-accordion-HN.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('tango-accordion'),
  },

  // -------------------------------------------------------------------------
  // GM 24-31: Guitar
  // -------------------------------------------------------------------------

  // GM 24: Acoustic Guitar (Nylon) -- FreePats
  'acoustic-guitar-nylon': {
    sfzRelativePath: 'freepats/spanish-classical-guitar/spanish-classical-guitar.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('acoustic-guitar-nylon'),
  },
  // GM 25: Acoustic Guitar (Steel) -- Discord GM Bank
  'acoustic-guitar-steel': {
    sfzRelativePath: 'discord-gm/025-acoustic-guitar-steel.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('acoustic-guitar-steel'),
  },
  // GM 26: Electric Guitar (Jazz) -- FreePats
  'electric-guitar-jazz': {
    sfzRelativePath: 'freepats/e-guitar-FSBS-jazz/e-guitar-FSBS-jazz.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-guitar-jazz'),
  },
  // GM 27: Electric Guitar (Clean) -- FreePats
  'electric-guitar-clean': {
    sfzRelativePath: 'freepats/e-guitar-FSBS-clean/e-guitar-FSBS-clean.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-guitar-clean'),
  },
  // GM 28: Electric Guitar (Muted) -- Standard Guitar
  'electric-guitar-muted': {
    sfzRelativePath: 'standard-guitar/standard-guitar.sfz',
    library: 'standard-guitar',
    gain: getBackendInstrumentGain('electric-guitar-muted'),
  },
  // GM 29: Overdriven Guitar -- FreePats
  'overdriven-guitar': {
    sfzRelativePath: 'freepats/e-guitar-FSBS-dist1/e-guitar-FSBS-dist1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('overdriven-guitar'),
  },
  // GM 30: Distortion Guitar -- FreePats
  'distortion-guitar': {
    sfzRelativePath: 'freepats/e-guitar-FSBS-dist2/e-guitar-FSBS-dist2.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('distortion-guitar'),
  },
  // GM 31: Guitar Harmonics -- Discord GM Bank
  'guitar-harmonics': {
    sfzRelativePath: 'discord-gm/031-guitar-harmonics.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('guitar-harmonics'),
  },

  // -------------------------------------------------------------------------
  // GM 32-39: Bass
  // -------------------------------------------------------------------------

  // GM 32: Acoustic Bass -- Karoryfer (Meatbass)
  'acoustic-bass': {
    sfzRelativePath: 'karoryfer/meatbass/meatbass.sfz',
    library: 'karoryfer',
    gain: getBackendInstrumentGain('acoustic-bass'),
  },
  // GM 33: Electric Bass (Finger) -- FreePats
  'electric-bass': {
    sfzRelativePath: 'freepats/electric-bass-YR/electric-bass-YR.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('electric-bass'),
  },
  // GM 34: Electric Bass (Pick) -- Discord GM Bank
  'electric-bass-pick': {
    sfzRelativePath: 'discord-gm/034-electric-bass-pick.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('electric-bass-pick'),
  },
  // GM 35: Fretless Bass -- Discord GM Bank
  'fretless-bass': {
    sfzRelativePath: 'discord-gm/035-fretless-bass.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fretless-bass'),
  },
  // GM 36: Slap Bass 1 -- Discord GM Bank
  'slap-bass-1': {
    sfzRelativePath: 'discord-gm/036-slap-bass-1.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('slap-bass-1'),
  },
  // GM 37: Slap Bass 2 -- Discord GM Bank
  'slap-bass-2': {
    sfzRelativePath: 'discord-gm/037-slap-bass-2.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('slap-bass-2'),
  },
  // GM 38: Synth Bass 1 -- FreePats
  'synth-bass-1': {
    sfzRelativePath: 'freepats/synth-bass-1/synth-bass-1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-bass-1'),
  },
  // GM 39: Synth Bass 2 -- FreePats
  'synth-bass-2': {
    sfzRelativePath: 'freepats/synth-bass-2/synth-bass-2.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-bass-2'),
  },

  // -------------------------------------------------------------------------
  // GM 40-47: Strings
  // -------------------------------------------------------------------------

  // GM 40: Violin -- VPO
  'violin': {
    sfzRelativePath: 'vpo/Strings/violin-solo-sustain.sfz',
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
    sfzRelativePath: 'vpo/Strings/contrabass-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('contrabass'),
  },
  // GM 44: Tremolo Strings -- VPO
  'tremolo-strings': {
    sfzRelativePath: 'vpo/Strings/strings-section-tremolo.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('tremolo-strings'),
  },
  // GM 45: Pizzicato Strings -- VPO
  'pizzicato-strings': {
    sfzRelativePath: 'vpo/Strings/strings-section-pizzicato.sfz',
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
    sfzRelativePath: 'vpo/Strings/strings-section-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('string-ensemble-1'),
  },
  // GM 49: String Ensemble 2 -- VPO
  'string-ensemble-2': {
    sfzRelativePath: 'vpo/Strings/strings-section-sustain-alt.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('string-ensemble-2'),
  },
  // GM 50: Synth Strings 1 -- FreePats
  'synth-strings-1': {
    sfzRelativePath: 'freepats/synth-strings-1/synth-strings-1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-strings-1'),
  },
  // GM 51: Synth Strings 2 -- FreePats
  'synth-strings-2': {
    sfzRelativePath: 'freepats/synth-strings-2/synth-strings-2.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-strings-2'),
  },
  // GM 52: Choir Aahs -- VPO
  'choir-aahs': {
    sfzRelativePath: 'vpo/Choir/choir-aahs-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('choir-aahs'),
  },
  // GM 53: Voice Oohs -- Discord GM Bank
  'voice-oohs': {
    sfzRelativePath: 'discord-gm/053-voice-oohs.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('voice-oohs'),
  },
  // GM 54: Synth Choir -- FreePats
  'synth-choir': {
    sfzRelativePath: 'freepats/synth-pad-choir/synth-pad-choir.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-choir'),
  },
  // GM 55: Orchestra Hit -- Discord GM Bank
  'orchestra-hit': {
    sfzRelativePath: 'discord-gm/055-orchestra-hit.sfz',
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
    sfzRelativePath: 'vpo/Brass/trumpet-solo-muted.sfz',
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
    sfzRelativePath: 'vpo/Brass/brass-section-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('brass-section'),
  },
  // GM 62: Synth Brass 1 -- FreePats
  'synth-brass-1': {
    sfzRelativePath: 'freepats/synth-brass-1/synth-brass-1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-brass-1'),
  },
  // GM 63: Synth Brass 2 -- FreePats
  'synth-brass-2': {
    sfzRelativePath: 'freepats/synth-brass-2/synth-brass-2.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-brass-2'),
  },

  // -------------------------------------------------------------------------
  // GM 64-71: Reed
  // -------------------------------------------------------------------------

  // GM 64: Soprano Sax -- MTG SoloSax
  'soprano-sax': {
    sfzRelativePath: 'mtg-solosax/soprano-sax.sfz',
    library: 'mtg-solosax',
    gain: getBackendInstrumentGain('soprano-sax'),
  },
  // GM 65: Alto Saxophone -- Karoryfer (Weresax)
  'alto-saxophone': {
    sfzRelativePath: 'karoryfer/weresax/weresax.sfz',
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
    sfzRelativePath: 'karoryfer/bear-sax/bear-sax.sfz',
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
    sfzRelativePath: 'discord-gm/075-pan-flute.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pan-flute'),
  },
  // GM 76: Blown Bottle -- Discord GM Bank
  'blown-bottle': {
    sfzRelativePath: 'discord-gm/076-blown-bottle.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('blown-bottle'),
  },
  // GM 77: Shakuhachi -- Discord GM Bank
  'shakuhachi': {
    sfzRelativePath: 'discord-gm/077-shakuhachi.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shakuhachi'),
  },
  // GM 78: Whistle -- Discord GM Bank
  'whistle': {
    sfzRelativePath: 'discord-gm/078-whistle.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('whistle'),
  },
  // GM 79: Ocarina -- FreePats
  'ocarina': {
    sfzRelativePath: 'freepats/ocarina1/ocarina1.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('ocarina'),
  },

  // -------------------------------------------------------------------------
  // GM 80-87: Synth Lead
  // -------------------------------------------------------------------------

  // GM 80: Lead 1 (Square) -- FreePats
  'lead-square': {
    sfzRelativePath: 'freepats/synth-square/synth-square.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-square'),
  },
  // GM 81: Lead 2 (Sawtooth) -- Discord GM Bank
  'lead-sawtooth': {
    sfzRelativePath: 'discord-gm/081-lead-sawtooth.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-sawtooth'),
  },
  // GM 82: Lead 3 (Calliope) -- FreePats
  'lead-calliope': {
    sfzRelativePath: 'freepats/synth-calliope/synth-calliope.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-calliope'),
  },
  // GM 83: Lead 4 (Chiff) -- Discord GM Bank
  'lead-chiff': {
    sfzRelativePath: 'discord-gm/083-lead-chiff.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-chiff'),
  },
  // GM 84: Lead 5 (Charang) -- Discord GM Bank
  'lead-charang': {
    sfzRelativePath: 'discord-gm/084-lead-charang.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-charang'),
  },
  // GM 85: Lead 6 (Voice) -- Discord GM Bank
  'lead-voice': {
    sfzRelativePath: 'discord-gm/085-lead-voice.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('lead-voice'),
  },
  // GM 86: Lead 7 (Fifths) -- FreePats
  'lead-fifths': {
    sfzRelativePath: 'freepats/synth-fifths/synth-fifths.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-fifths'),
  },
  // GM 87: Lead 8 (Bass + Lead) -- FreePats
  'lead-bass-lead': {
    sfzRelativePath: 'freepats/synth-bass-lead/synth-bass-lead.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('lead-bass-lead'),
  },

  // -------------------------------------------------------------------------
  // GM 88-95: Synth Pad
  // -------------------------------------------------------------------------

  // GM 88: Pad 1 (New Age) -- FreePats
  'pad-new-age': {
    sfzRelativePath: 'freepats/new-age/new-age.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-new-age'),
  },
  // GM 89: Pad 2 (Warm) -- Discord GM Bank
  'pad-warm': {
    sfzRelativePath: 'discord-gm/089-pad-warm.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-warm'),
  },
  // GM 90: Pad 3 (Polysynth) -- Discord GM Bank
  'pad-polysynth': {
    sfzRelativePath: 'discord-gm/090-pad-polysynth.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-polysynth'),
  },
  // GM 91: Pad 4 (Choir) -- FreePats
  'pad-choir': {
    sfzRelativePath: 'freepats/synth-pad-choir/synth-pad-choir.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-choir'),
  },
  // GM 92: Pad 5 (Bowed) -- FreePats
  'pad-bowed': {
    sfzRelativePath: 'freepats/synth-pad-bowed/synth-pad-bowed.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-bowed'),
  },
  // GM 93: Pad 6 (Metallic) -- Discord GM Bank
  'pad-metallic': {
    sfzRelativePath: 'discord-gm/093-pad-metallic.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-metallic'),
  },
  // GM 94: Pad 7 (Halo) -- Discord GM Bank
  'pad-halo': {
    sfzRelativePath: 'discord-gm/094-pad-halo.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('pad-halo'),
  },
  // GM 95: Pad 8 (Sweep) -- FreePats
  'pad-sweep': {
    sfzRelativePath: 'freepats/sweep-pad/sweep-pad.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('pad-sweep'),
  },

  // -------------------------------------------------------------------------
  // GM 96-103: Synth Effects
  // -------------------------------------------------------------------------

  // GM 96: FX 1 (Rain) -- Discord GM Bank
  'fx-rain': {
    sfzRelativePath: 'discord-gm/096-fx-rain.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-rain'),
  },
  // GM 97: FX 2 (Soundtrack) -- FreePats
  'fx-soundtrack': {
    sfzRelativePath: 'freepats/synth-soundtrack/synth-soundtrack.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-soundtrack'),
  },
  // GM 98: FX 3 (Crystal) -- FreePats
  'fx-crystal': {
    sfzRelativePath: 'freepats/synth-crystal/synth-crystal.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-crystal'),
  },
  // GM 99: FX 4 (Atmosphere) -- Discord GM Bank
  'fx-atmosphere': {
    sfzRelativePath: 'discord-gm/099-fx-atmosphere.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-atmosphere'),
  },
  // GM 100: FX 5 (Brightness) -- Discord GM Bank
  'fx-brightness': {
    sfzRelativePath: 'discord-gm/100-fx-brightness.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-brightness'),
  },
  // GM 101: FX 6 (Goblins) -- FreePats
  'fx-goblins': {
    sfzRelativePath: 'freepats/synth-goblins/synth-goblins.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-goblins'),
  },
  // GM 102: FX 7 (Echoes) -- Discord GM Bank
  'fx-echoes': {
    sfzRelativePath: 'discord-gm/102-fx-echoes.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('fx-echoes'),
  },
  // GM 103: FX 8 (Sci-Fi) -- FreePats
  'fx-sci-fi': {
    sfzRelativePath: 'freepats/synth-scifi/synth-scifi.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('fx-sci-fi'),
  },

  // -------------------------------------------------------------------------
  // GM 104-111: Ethnic
  // -------------------------------------------------------------------------

  // GM 104: Sitar -- Discord GM Bank
  'sitar': {
    sfzRelativePath: 'discord-gm/104-sitar.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('sitar'),
  },
  // GM 105: Banjo -- Discord GM Bank
  'banjo': {
    sfzRelativePath: 'discord-gm/105-banjo.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('banjo'),
  },
  // GM 106: Shamisen -- Discord GM Bank
  'shamisen': {
    sfzRelativePath: 'discord-gm/106-shamisen.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shamisen'),
  },
  // GM 107: Koto -- Discord GM Bank
  'koto': {
    sfzRelativePath: 'discord-gm/107-koto.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('koto'),
  },
  // GM 108: Kalimba -- Discord GM Bank
  'kalimba': {
    sfzRelativePath: 'discord-gm/108-kalimba.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('kalimba'),
  },
  // GM 109: Bagpipe -- FreePats
  'bagpipe': {
    sfzRelativePath: 'freepats/bagpipe/bagpipe.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('bagpipe'),
  },
  // GM 110: Fiddle -- VPO (uses violin)
  'fiddle': {
    sfzRelativePath: 'vpo/Strings/violin-solo-sustain.sfz',
    library: 'vpo',
    gain: getBackendInstrumentGain('fiddle'),
  },
  // GM 111: Shanai -- Discord GM Bank
  'shanai': {
    sfzRelativePath: 'discord-gm/111-shanai.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('shanai'),
  },

  // -------------------------------------------------------------------------
  // GM 112-119: Percussive
  // -------------------------------------------------------------------------

  // GM 112: Tinkle Bell -- Discord GM Bank
  'tinkle-bell': {
    sfzRelativePath: 'discord-gm/112-tinkle-bell.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('tinkle-bell'),
  },
  // GM 113: Agogo -- Discord GM Bank
  'agogo': {
    sfzRelativePath: 'discord-gm/113-agogo.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('agogo'),
  },
  // GM 114: Steel Drums -- jSteelDrum
  'steel-drums': {
    sfzRelativePath: 'jsteeldrum/Steel Drum1.sfz',
    library: 'jsteeldrum',
    gain: getBackendInstrumentGain('steel-drums'),
  },
  // GM 115: Woodblock -- Discord GM Bank
  'woodblock': {
    sfzRelativePath: 'discord-gm/115-woodblock.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('woodblock'),
  },
  // GM 116: Taiko Drum -- Discord GM Bank
  'taiko-drum': {
    sfzRelativePath: 'discord-gm/116-taiko-drum.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('taiko-drum'),
  },
  // GM 117: Melodic Tom -- Discord GM Bank
  'melodic-tom': {
    sfzRelativePath: 'discord-gm/117-melodic-tom.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('melodic-tom'),
  },
  // GM 118: Synth Drum -- FreePats
  'synth-drum': {
    sfzRelativePath: 'freepats/synthesizer-percussion/synthesizer-percussion.sfz',
    library: 'freepats',
    gain: getBackendInstrumentGain('synth-drum'),
  },
  // GM 119: Reverse Cymbal -- Discord GM Bank
  'reverse-cymbal': {
    sfzRelativePath: 'discord-gm/119-reverse-cymbal.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('reverse-cymbal'),
  },

  // -------------------------------------------------------------------------
  // GM 120-127: Sound Effects
  // -------------------------------------------------------------------------

  // GM 120: Guitar Fret Noise -- Discord GM Bank
  'guitar-fret-noise': {
    sfzRelativePath: 'discord-gm/120-guitar-fret-noise.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('guitar-fret-noise'),
  },
  // GM 121: Breath Noise -- Discord GM Bank
  'breath-noise': {
    sfzRelativePath: 'discord-gm/121-breath-noise.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('breath-noise'),
  },
  // GM 122: Seashore -- Discord GM Bank
  'seashore': {
    sfzRelativePath: 'discord-gm/122-seashore.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('seashore'),
  },
  // GM 123: Bird Tweet -- Discord GM Bank
  'bird-tweet': {
    sfzRelativePath: 'discord-gm/123-bird-tweet.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('bird-tweet'),
  },
  // GM 124: Telephone Ring -- Discord GM Bank
  'telephone-ring': {
    sfzRelativePath: 'discord-gm/124-telephone-ring.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('telephone-ring'),
  },
  // GM 125: Helicopter -- Discord GM Bank
  'helicopter': {
    sfzRelativePath: 'discord-gm/125-helicopter.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('helicopter'),
  },
  // GM 126: Applause -- Discord GM Bank
  'applause': {
    sfzRelativePath: 'discord-gm/126-applause.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('applause'),
  },
  // GM 127: Gunshot -- Discord GM Bank
  'gunshot': {
    sfzRelativePath: 'discord-gm/127-gunshot.sfz',
    library: 'discord-gm',
    gain: getBackendInstrumentGain('gunshot'),
  },

  // -------------------------------------------------------------------------
  // Non-GM
  // -------------------------------------------------------------------------

  // Drum Kit -- Discord GM Bank percussion
  'drum-kit': {
    sfzRelativePath: 'discord-gm/000-percussion.sfz',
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
