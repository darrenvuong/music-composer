import type { InstrumentDefinition, InstrumentFamily } from 'types';

/**
 * Registry of all available instruments with their metadata.
 *
 * Each instrument has information needed for:
 * - Notation rendering (clefs, ranges)
 * - Transposition (concert pitch adjustment)
 * - Audio playback (soundfont mapping)
 */
export const INSTRUMENTS: Record<string, InstrumentDefinition> = {
  // Keyboard - Piano uses SplendidGrandPiano (special case in loader, no soundfontLibrary needed)
  piano: {
    id: 'piano',
    name: 'Piano',
    nameShort: 'Pno.',
    family: 'keyboard',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: 0,
    writtenRange: { low: 'A0', high: 'C8' },
    soundingRange: { low: 'A0', high: 'C8' },
    soundfontId: 'piano',
    staveRanges: [
      { low: 'C4', high: 'C7' },  // Treble: middle C up
      { low: 'C1', high: 'C4' },  // Bass: up to middle C
    ],
  },
  harpsichord: {
    id: 'harpsichord',
    name: 'Harpsichord',
    nameShort: 'Hpsd.',
    family: 'keyboard',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: 0,
    writtenRange: { low: 'F1', high: 'C6' },
    soundingRange: { low: 'F1', high: 'C6' },
    soundfontId: 'harpsichord',
    soundfontLibrary: 'vcsl',
    staveRanges: [
      { low: 'C4', high: 'C6' },
      { low: 'F1', high: 'C4' },
    ],
  },
  'pipe-organ': {
    id: 'pipe-organ',
    name: 'Pipe Organ',
    nameShort: 'Org.',
    family: 'keyboard',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: 0,
    writtenRange: { low: 'C2', high: 'C7' },
    soundingRange: { low: 'C2', high: 'C7' },
    soundfontId: 'pipe-organ',
    soundfontLibrary: 'vcsl',
    staveRanges: [
      { low: 'C4', high: 'C7' },
      { low: 'C2', high: 'C4' },
    ],
  },

  // Strings - Use GM (VCSL doesn't have orchestral strings)
  violin: {
    id: 'violin',
    name: 'Violin',
    nameShort: 'Vln.',
    family: 'strings',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'G3', high: 'E7' },
    soundingRange: { low: 'G3', high: 'E7' },
    soundfontId: 'violin',
    soundfontLibrary: 'gm',
  },
  viola: {
    id: 'viola',
    name: 'Viola',
    nameShort: 'Vla.',
    family: 'strings',
    defaultClefs: ['alto'],
    transposition: 0,
    writtenRange: { low: 'C3', high: 'E6' },
    soundingRange: { low: 'C3', high: 'E6' },
    soundfontId: 'viola',
    soundfontLibrary: 'gm',
  },
  cello: {
    id: 'cello',
    name: 'Cello',
    nameShort: 'Vc.',
    family: 'strings',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'C2', high: 'A5' },
    soundingRange: { low: 'C2', high: 'A5' },
    soundfontId: 'cello',
    soundfontLibrary: 'gm',
  },
  contrabass: {
    id: 'contrabass',
    name: 'Contrabass',
    nameShort: 'Cb.',
    family: 'strings',
    defaultClefs: ['bass'],
    transposition: 0, // Sounds octave lower than written but notated in bass clef
    writtenRange: { low: 'C1', high: 'G4' },
    soundingRange: { low: 'C1', high: 'G4' },
    soundfontId: 'contrabass',
    soundfontLibrary: 'gm',
  },

  // Woodwinds - Use GM (VCSL doesn't have orchestral woodwinds)
  flute: {
    id: 'flute',
    name: 'Flute',
    nameShort: 'Fl.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'C4', high: 'D7' },
    soundingRange: { low: 'C4', high: 'D7' },
    soundfontId: 'flute',
    soundfontLibrary: 'gm',
  },
  piccolo: {
    id: 'piccolo',
    name: 'Piccolo',
    nameShort: 'Picc.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: -12, // Sounds octave higher than written
    writtenRange: { low: 'D4', high: 'C7' },
    soundingRange: { low: 'D5', high: 'C8' },
    soundfontId: 'piccolo',
    soundfontLibrary: 'gm',
  },
  oboe: {
    id: 'oboe',
    name: 'Oboe',
    nameShort: 'Ob.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'Bb3', high: 'G6' },
    soundingRange: { low: 'Bb3', high: 'G6' },
    soundfontId: 'oboe',
    soundfontLibrary: 'gm',
  },
  'english-horn': {
    id: 'english-horn',
    name: 'English Horn',
    nameShort: 'E.H.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 7, // F instrument: written C sounds F (perfect 5th lower)
    writtenRange: { low: 'E3', high: 'C6' },
    soundingRange: { low: 'A2', high: 'F5' },
    soundfontId: 'english-horn',
    soundfontLibrary: 'gm',
  },
  clarinet: {
    id: 'clarinet',
    name: 'Clarinet in Bb',
    nameShort: 'Cl.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 2, // Bb instrument: written C sounds Bb (down 2 semitones)
    writtenRange: { low: 'E3', high: 'C7' },
    soundingRange: { low: 'D3', high: 'Bb6' },
    soundfontId: 'clarinet',
    soundfontLibrary: 'gm',
  },
  bassoon: {
    id: 'bassoon',
    name: 'Bassoon',
    nameShort: 'Bsn.',
    family: 'woodwind',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'Bb1', high: 'Eb5' },
    soundingRange: { low: 'Bb1', high: 'Eb5' },
    soundfontId: 'bassoon',
    soundfontLibrary: 'gm',
  },
  'tenor-saxophone': {
    id: 'tenor-saxophone',
    name: 'Tenor Saxophone',
    nameShort: 'T.Sx.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 14, // Bb instrument + octave: written C sounds Bb an octave lower
    writtenRange: { low: 'Bb3', high: 'F#6' },
    soundingRange: { low: 'Ab2', high: 'E5' },
    soundfontId: 'tenor-saxophone',
    soundfontLibrary: 'vcsl',
  },
  recorder: {
    id: 'recorder',
    name: 'Alto Recorder',
    nameShort: 'Rec.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'F4', high: 'G6' },
    soundingRange: { low: 'F4', high: 'G6' },
    soundfontId: 'recorder',
    soundfontLibrary: 'vcsl',
  },
  'alto-saxophone': {
    id: 'alto-saxophone',
    name: 'Alto Saxophone',
    nameShort: 'A.Sx.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 9, // Eb instrument: written C sounds Eb (down major 6th = 9 semitones)
    writtenRange: { low: 'Bb3', high: 'F#6' },
    soundingRange: { low: 'Db3', high: 'A5' },
    soundfontId: 'alto-saxophone',
    soundfontLibrary: 'gm',
  },

  // Brass - Use GM (VCSL doesn't have orchestral brass)
  trumpet: {
    id: 'trumpet',
    name: 'Trumpet in Bb',
    nameShort: 'Tpt.',
    family: 'brass',
    defaultClefs: ['treble'],
    transposition: 2, // Bb instrument
    writtenRange: { low: 'F#3', high: 'D6' },
    soundingRange: { low: 'E3', high: 'C6' },
    soundfontId: 'trumpet',
    soundfontLibrary: 'gm',
  },
  'french-horn': {
    id: 'french-horn',
    name: 'French Horn in F',
    nameShort: 'Hn.',
    family: 'brass',
    defaultClefs: ['treble'],
    transposition: 7, // F instrument: written C sounds F (perfect 5th lower)
    writtenRange: { low: 'F#2', high: 'C6' },
    soundingRange: { low: 'B1', high: 'F5' },
    soundfontId: 'french-horn',
    soundfontLibrary: 'gm',
  },
  trombone: {
    id: 'trombone',
    name: 'Trombone',
    nameShort: 'Tbn.',
    family: 'brass',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'E2', high: 'F5' },
    soundingRange: { low: 'E2', high: 'F5' },
    soundfontId: 'trombone',
    soundfontLibrary: 'gm',
  },
  tuba: {
    id: 'tuba',
    name: 'Tuba',
    nameShort: 'Tba.',
    family: 'brass',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'D1', high: 'F4' },
    soundingRange: { low: 'D1', high: 'F4' },
    soundfontId: 'tuba',
    soundfontLibrary: 'gm',
  },

  // Drum Kit - uses smplr DrumMachine (TR-808)
  'drum-kit': {
    id: 'drum-kit',
    name: 'Drum Kit',
    nameShort: 'Drums',
    family: 'percussion',
    defaultClefs: ['percussion'],
    transposition: 0,
    writtenRange: { low: 'C2', high: 'G5' },
    soundingRange: { low: 'C2', high: 'G5' },
    soundfontId: 'drum-kit',
  },

  // Pitched Percussion - All use VCSL
  timpani: {
    id: 'timpani',
    name: 'Timpani',
    nameShort: 'Timp.',
    family: 'percussion',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'F2', high: 'G3' },
    soundingRange: { low: 'F2', high: 'G3' },
    soundfontId: 'timpani',
    soundfontLibrary: 'vcsl',
  },
  xylophone: {
    id: 'xylophone',
    name: 'Xylophone',
    nameShort: 'Xyl.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: -12, // Sounds octave higher than written
    writtenRange: { low: 'F4', high: 'C7' },
    soundingRange: { low: 'F5', high: 'C8' },
    soundfontId: 'xylophone',
    soundfontLibrary: 'vcsl',
  },
  glockenspiel: {
    id: 'glockenspiel',
    name: 'Glockenspiel',
    nameShort: 'Glock.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: -24, // Sounds two octaves higher than written
    writtenRange: { low: 'G3', high: 'C6' },
    soundingRange: { low: 'G5', high: 'C8' },
    soundfontId: 'glockenspiel',
    soundfontLibrary: 'vcsl',
  },
  vibraphone: {
    id: 'vibraphone',
    name: 'Vibraphone',
    nameShort: 'Vib.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'F3', high: 'F6' },
    soundingRange: { low: 'F3', high: 'F6' },
    soundfontId: 'vibraphone',
    soundfontLibrary: 'vcsl',
  },
  marimba: {
    id: 'marimba',
    name: 'Marimba',
    nameShort: 'Mar.',
    family: 'percussion',
    defaultClefs: ['treble', 'bass'], // Grand staff for full range
    transposition: 0,
    writtenRange: { low: 'A2', high: 'C7' },
    soundingRange: { low: 'A2', high: 'C7' },
    soundfontId: 'marimba',
    soundfontLibrary: 'vcsl',
    staveRanges: [
      { low: 'C4', high: 'C7' },
      { low: 'A2', high: 'C4' },
    ],
  },
  'tubular-bells': {
    id: 'tubular-bells',
    name: 'Tubular Bells',
    nameShort: 'T.B.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'C4', high: 'F5' },
    soundingRange: { low: 'C4', high: 'F5' },
    soundfontId: 'tubular-bells',
    soundfontLibrary: 'vcsl',
  },
  celesta: {
    id: 'celesta',
    name: 'Celesta',
    nameShort: 'Cel.',
    family: 'percussion',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: -12, // Sounds octave higher than written
    writtenRange: { low: 'C4', high: 'C8' },
    soundingRange: { low: 'C5', high: 'C9' },
    soundfontId: 'celesta',
    soundfontLibrary: 'gm',
    staveRanges: [
      { low: 'C5', high: 'C8' },
      { low: 'C4', high: 'C5' },
    ],
  },

  // Plucked - Use VCSL for harp, GM for guitars/bass
  harp: {
    id: 'harp',
    name: 'Concert Harp',
    nameShort: 'Hp.',
    family: 'plucked',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: 0,
    writtenRange: { low: 'C1', high: 'G7' },
    soundingRange: { low: 'C1', high: 'G7' },
    soundfontId: 'harp',
    soundfontLibrary: 'vcsl',
    staveRanges: [
      { low: 'C4', high: 'G7' },
      { low: 'C1', high: 'C4' },
    ],
  },
  'acoustic-guitar-nylon': {
    id: 'acoustic-guitar-nylon',
    name: 'Classical Guitar',
    nameShort: 'Gtr.',
    family: 'plucked',
    defaultClefs: ['treble'],
    transposition: -12, // Sounds octave lower than written
    writtenRange: { low: 'E3', high: 'B6' },
    soundingRange: { low: 'E2', high: 'B5' },
    soundfontId: 'acoustic-guitar-nylon',
    soundfontLibrary: 'gm',
  },
  'acoustic-guitar-steel': {
    id: 'acoustic-guitar-steel',
    name: 'Acoustic Guitar',
    nameShort: 'Ac.Gtr.',
    family: 'plucked',
    defaultClefs: ['treble'],
    transposition: -12, // Sounds octave lower than written
    writtenRange: { low: 'E3', high: 'D7' },
    soundingRange: { low: 'E2', high: 'D6' },
    soundfontId: 'acoustic-guitar-steel',
    soundfontLibrary: 'gm',
  },
  'acoustic-bass': {
    id: 'acoustic-bass',
    name: 'Acoustic Bass',
    nameShort: 'A.Bs.',
    family: 'plucked',
    defaultClefs: ['bass'],
    transposition: -12, // Sounds octave lower than written (like contrabass)
    writtenRange: { low: 'E2', high: 'G4' },
    soundingRange: { low: 'E1', high: 'G3' },
    soundfontId: 'acoustic-bass',
    soundfontLibrary: 'gm',
  },
  'electric-bass': {
    id: 'electric-bass',
    name: 'Electric Bass',
    nameShort: 'E.Bs.',
    family: 'plucked',
    defaultClefs: ['bass'],
    transposition: -12, // Sounds octave lower than written
    writtenRange: { low: 'E2', high: 'G4' },
    soundingRange: { low: 'E1', high: 'G3' },
    soundfontId: 'electric-bass',
    soundfontLibrary: 'gm',
  },

  // ============================================================
  // GM VARIANTS - For A/B quality comparison testing (percussion only)
  // VCSL has high-quality percussion samples, GM variants allow comparison
  // Strings/Woodwinds/Brass only available via GM (no VCSL samples exist)
  // ============================================================

  // Percussion GM
  'timpani-gm': {
    id: 'timpani-gm',
    name: 'Timpani (GM)',
    nameShort: 'Timp.',
    family: 'percussion',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'D2', high: 'C4' },
    soundingRange: { low: 'D2', high: 'C4' },
    soundfontId: 'timpani',
    soundfontLibrary: 'gm',
  },
  'xylophone-gm': {
    id: 'xylophone-gm',
    name: 'Xylophone (GM)',
    nameShort: 'Xyl.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: -12,
    writtenRange: { low: 'F4', high: 'C7' },
    soundingRange: { low: 'F5', high: 'C8' },
    soundfontId: 'xylophone',
    soundfontLibrary: 'gm',
  },
  'vibraphone-gm': {
    id: 'vibraphone-gm',
    name: 'Vibraphone (GM)',
    nameShort: 'Vib.',
    family: 'percussion',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'F3', high: 'F6' },
    soundingRange: { low: 'F3', high: 'F6' },
    soundfontId: 'vibraphone',
    soundfontLibrary: 'gm',
  },
  'marimba-gm': {
    id: 'marimba-gm',
    name: 'Marimba (GM)',
    nameShort: 'Mar.',
    family: 'percussion',
    defaultClefs: ['treble', 'bass'],
    transposition: 0,
    writtenRange: { low: 'A2', high: 'C7' },
    soundingRange: { low: 'A2', high: 'C7' },
    soundfontId: 'marimba',
    soundfontLibrary: 'gm',
    staveRanges: [
      { low: 'C4', high: 'C7' },
      { low: 'A2', high: 'C4' },
    ],
  },
};

/**
 * Check if an instrument is a GM variant (for A/B testing).
 */
function isGMVariant(inst: InstrumentDefinition): boolean {
  return inst.id.endsWith('-gm');
}

/**
 * Get an instrument definition by ID.
 * @param id The instrument ID (e.g., 'piano', 'violin', 'violin-gm')
 * @returns The instrument definition or undefined if not found
 */
export function getInstrument(id: string): InstrumentDefinition | undefined {
  return INSTRUMENTS[id];
}

/**
 * Get all instruments in a given family.
 * By default, excludes GM variants (use includeGM to include them).
 * @param family The instrument family to filter by
 * @param includeGM Whether to include GM variants (default: false)
 * @returns Array of instrument definitions in that family
 */
export function getInstrumentsByFamily(
  family: InstrumentFamily,
  includeGM: boolean = false
): InstrumentDefinition[] {
  return Object.values(INSTRUMENTS).filter(
    inst => inst.family === family && (includeGM || !isGMVariant(inst))
  );
}

/**
 * Get all available instruments (VCSL only, excludes GM variants).
 * @returns Array of all VCSL instrument definitions
 */
export function getAllInstruments(): InstrumentDefinition[] {
  return Object.values(INSTRUMENTS).filter(inst => !isGMVariant(inst));
}

/**
 * Get all GM variant instruments (for A/B quality testing).
 * @returns Array of all GM variant instrument definitions
 */
export function getGMInstruments(): InstrumentDefinition[] {
  return Object.values(INSTRUMENTS).filter(inst => isGMVariant(inst));
}

/**
 * Get all instruments including GM variants.
 * @returns Array of all instrument definitions (VCSL + GM)
 */
export function getAllInstrumentsIncludingGM(): InstrumentDefinition[] {
  return Object.values(INSTRUMENTS);
}

/**
 * List of all instrument families for UI filtering/grouping.
 */
export const INSTRUMENT_FAMILIES: InstrumentFamily[] = [
  'keyboard',
  'strings',
  'woodwind',
  'brass',
  'percussion',
  'voice',
  'plucked',
];
