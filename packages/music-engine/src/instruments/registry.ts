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
  // Keyboard
  piano: {
    id: 'piano',
    name: 'Piano',
    nameShort: 'Pno.',
    family: 'keyboard',
    defaultClefs: ['treble', 'bass'], // Grand staff
    transposition: 0,
    writtenRange: { low: 'A0', high: 'C8' },
    soundingRange: { low: 'A0', high: 'C8' },
    soundfontId: 'piano', // Already supported in audio-bridge
  },

  // Strings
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
  },

  // Woodwinds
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
  },

  // Brass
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
  },
};

/**
 * Get an instrument definition by ID.
 * @param id The instrument ID (e.g., 'piano', 'violin')
 * @returns The instrument definition or undefined if not found
 */
export function getInstrument(id: string): InstrumentDefinition | undefined {
  return INSTRUMENTS[id];
}

/**
 * Get all instruments in a given family.
 * @param family The instrument family to filter by
 * @returns Array of instrument definitions in that family
 */
export function getInstrumentsByFamily(family: InstrumentFamily): InstrumentDefinition[] {
  return Object.values(INSTRUMENTS).filter(inst => inst.family === family);
}

/**
 * Get all available instruments.
 * @returns Array of all instrument definitions
 */
export function getAllInstruments(): InstrumentDefinition[] {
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
