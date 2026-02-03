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
  },

  // Strings - All use VCSL (high quality, CC0 licensed)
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
  },

  // Woodwinds - All use VCSL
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
  },

  // Brass - All use VCSL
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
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
    soundfontLibrary: 'vcsl',
  },

  // Pitched Percussion - All use VCSL
  timpani: {
    id: 'timpani',
    name: 'Timpani',
    nameShort: 'Timp.',
    family: 'percussion',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'D2', high: 'C4' },
    soundingRange: { low: 'D2', high: 'C4' },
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

  // ============================================================
  // GM VARIANTS - For A/B quality comparison testing
  // Use these to compare VCSL (high quality) vs GM (smaller files)
  // ============================================================

  // Strings GM
  'violin-gm': {
    id: 'violin-gm',
    name: 'Violin (GM)',
    nameShort: 'Vln.',
    family: 'strings',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'G3', high: 'E7' },
    soundingRange: { low: 'G3', high: 'E7' },
    soundfontId: 'violin',
    soundfontLibrary: 'gm',
  },
  'viola-gm': {
    id: 'viola-gm',
    name: 'Viola (GM)',
    nameShort: 'Vla.',
    family: 'strings',
    defaultClefs: ['alto'],
    transposition: 0,
    writtenRange: { low: 'C3', high: 'E6' },
    soundingRange: { low: 'C3', high: 'E6' },
    soundfontId: 'viola',
    soundfontLibrary: 'gm',
  },
  'cello-gm': {
    id: 'cello-gm',
    name: 'Cello (GM)',
    nameShort: 'Vc.',
    family: 'strings',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'C2', high: 'A5' },
    soundingRange: { low: 'C2', high: 'A5' },
    soundfontId: 'cello',
    soundfontLibrary: 'gm',
  },
  'contrabass-gm': {
    id: 'contrabass-gm',
    name: 'Contrabass (GM)',
    nameShort: 'Cb.',
    family: 'strings',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'C1', high: 'G4' },
    soundingRange: { low: 'C1', high: 'G4' },
    soundfontId: 'contrabass',
    soundfontLibrary: 'gm',
  },

  // Woodwinds GM
  'flute-gm': {
    id: 'flute-gm',
    name: 'Flute (GM)',
    nameShort: 'Fl.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'C4', high: 'D7' },
    soundingRange: { low: 'C4', high: 'D7' },
    soundfontId: 'flute',
    soundfontLibrary: 'gm',
  },
  'oboe-gm': {
    id: 'oboe-gm',
    name: 'Oboe (GM)',
    nameShort: 'Ob.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 0,
    writtenRange: { low: 'Bb3', high: 'G6' },
    soundingRange: { low: 'Bb3', high: 'G6' },
    soundfontId: 'oboe',
    soundfontLibrary: 'gm',
  },
  'clarinet-gm': {
    id: 'clarinet-gm',
    name: 'Clarinet (GM)',
    nameShort: 'Cl.',
    family: 'woodwind',
    defaultClefs: ['treble'],
    transposition: 2,
    writtenRange: { low: 'E3', high: 'C7' },
    soundingRange: { low: 'D3', high: 'Bb6' },
    soundfontId: 'clarinet',
    soundfontLibrary: 'gm',
  },
  'bassoon-gm': {
    id: 'bassoon-gm',
    name: 'Bassoon (GM)',
    nameShort: 'Bsn.',
    family: 'woodwind',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'Bb1', high: 'Eb5' },
    soundingRange: { low: 'Bb1', high: 'Eb5' },
    soundfontId: 'bassoon',
    soundfontLibrary: 'gm',
  },

  // Brass GM
  'trumpet-gm': {
    id: 'trumpet-gm',
    name: 'Trumpet (GM)',
    nameShort: 'Tpt.',
    family: 'brass',
    defaultClefs: ['treble'],
    transposition: 2,
    writtenRange: { low: 'F#3', high: 'D6' },
    soundingRange: { low: 'E3', high: 'C6' },
    soundfontId: 'trumpet',
    soundfontLibrary: 'gm',
  },
  'french-horn-gm': {
    id: 'french-horn-gm',
    name: 'French Horn (GM)',
    nameShort: 'Hn.',
    family: 'brass',
    defaultClefs: ['treble'],
    transposition: 7,
    writtenRange: { low: 'F#2', high: 'C6' },
    soundingRange: { low: 'B1', high: 'F5' },
    soundfontId: 'french-horn',
    soundfontLibrary: 'gm',
  },
  'trombone-gm': {
    id: 'trombone-gm',
    name: 'Trombone (GM)',
    nameShort: 'Tbn.',
    family: 'brass',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'E2', high: 'F5' },
    soundingRange: { low: 'E2', high: 'F5' },
    soundfontId: 'trombone',
    soundfontLibrary: 'gm',
  },
  'tuba-gm': {
    id: 'tuba-gm',
    name: 'Tuba (GM)',
    nameShort: 'Tba.',
    family: 'brass',
    defaultClefs: ['bass'],
    transposition: 0,
    writtenRange: { low: 'D1', high: 'F4' },
    soundingRange: { low: 'D1', high: 'F4' },
    soundfontId: 'tuba',
    soundfontLibrary: 'gm',
  },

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
