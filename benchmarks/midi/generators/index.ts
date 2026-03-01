/**
 * Benchmark MIDI Generator Index
 *
 * Master index exporting all generator functions and the collected
 * ALL_GENERATORS array for batch generation.
 */

import { Midi } from '@tonejs/midi';

/** A single benchmark MIDI generator entry. */
export interface GeneratorEntry {
  /** Filename stem, e.g. "dynamics-range" */
  name: string;
  /** What failure this file is designed to expose */
  description: string;
  /** The generated MIDI object */
  midi: Midi;
}

// Dynamics generators
export {
  generateDynamicsRange,
  generateCrescendoDecrescendo,
  generateSubitoDynamics,
} from './dynamics';

// Pedal generators
export {
  generateLongPedalSpan,
  generatePedalAcrossChords,
  generateHalfPedal,
} from './pedal';

// Polyphony generators
export {
  generateDensePolyphony,
  generateThickChords,
  generateRapidArpeggios,
} from './polyphony';

// Tempo generators
export {
  generateAccelerando,
  generateRitardando,
  generateAbruptTempoShifts,
} from './tempo';

// Articulation generators
export {
  generateTrillsTremolos,
  generateRapidRepeatedNotes,
} from './articulation';

// Edge case generators
export {
  generateSilenceGaps,
  generateExtremeRegisters,
  generateMaxVelocity,
} from './edgeCases';

// Import all for the ALL_GENERATORS collection
import { generateDynamicsRange, generateCrescendoDecrescendo, generateSubitoDynamics } from './dynamics';
import { generateLongPedalSpan, generatePedalAcrossChords, generateHalfPedal } from './pedal';
import { generateDensePolyphony, generateThickChords, generateRapidArpeggios } from './polyphony';
import { generateAccelerando, generateRitardando, generateAbruptTempoShifts } from './tempo';
import { generateTrillsTremolos, generateRapidRepeatedNotes } from './articulation';
import { generateSilenceGaps, generateExtremeRegisters, generateMaxVelocity } from './edgeCases';

/**
 * All benchmark generators collected. Call each function to get the GeneratorEntry.
 * 17 total: dynamics(3) + pedal(3) + polyphony(3) + tempo(3) + articulation(2) + edgeCases(3)
 */
export const ALL_GENERATORS: GeneratorEntry[] = [
  // Dynamics (3)
  generateDynamicsRange(),
  generateCrescendoDecrescendo(),
  generateSubitoDynamics(),
  // Pedal (3)
  generateLongPedalSpan(),
  generatePedalAcrossChords(),
  generateHalfPedal(),
  // Polyphony (3)
  generateDensePolyphony(),
  generateThickChords(),
  generateRapidArpeggios(),
  // Tempo (3)
  generateAccelerando(),
  generateRitardando(),
  generateAbruptTempoShifts(),
  // Articulation (2)
  generateTrillsTremolos(),
  generateRapidRepeatedNotes(),
  // Edge Cases (3)
  generateSilenceGaps(),
  generateExtremeRegisters(),
  generateMaxVelocity(),
];
