/**
 * Drum Sequencer Demo Utilities
 *
 * This module provides demo patterns and playback integration
 * for testing the DrumSequencer component.
 */

import type { DrumPattern, ScheduledNote } from 'types';
import { createEmptyPattern, togglePatternStep } from 'music-engine';
import { playComposition, initAudio, isAudioInitialized } from 'audio-bridge';

/**
 * Create a basic rock beat pattern.
 * - Kick on 1, 5, 9, 13 (every beat 1 and 3)
 * - Snare on 5, 13 (beats 2 and 4)
 * - Hi-hat on every other step
 */
export function createRockBeatPattern(): DrumPattern {
  let pattern = createEmptyPattern('acoustic', 16, 1);

  // Kick drum on beats 1 and 3 (steps 0, 8)
  pattern = togglePatternStep(pattern, 'kick', 0, 100);
  pattern = togglePatternStep(pattern, 'kick', 8, 100);

  // Snare on beats 2 and 4 (steps 4, 12)
  pattern = togglePatternStep(pattern, 'snare', 4, 100);
  pattern = togglePatternStep(pattern, 'snare', 12, 100);

  // Hi-hat closed on every other step
  for (let i = 0; i < 16; i += 2) {
    pattern = togglePatternStep(pattern, 'hihat-closed', i, 80);
  }

  pattern.name = 'Rock Beat';
  return pattern;
}

/**
 * Create an electronic pattern.
 * - 808 kick on 1, offbeat on 11
 * - Snare on beats 2 and 4
 * - Closed hat pattern
 * - Clap layered with snare
 */
export function createElectronicPattern(): DrumPattern {
  let pattern = createEmptyPattern('electronic', 16, 1);

  // 808 kick with syncopation
  pattern = togglePatternStep(pattern, 'kick', 0, 127);
  pattern = togglePatternStep(pattern, 'kick', 10, 90);

  // Snare on backbeat
  pattern = togglePatternStep(pattern, 'snare', 4, 100);
  pattern = togglePatternStep(pattern, 'snare', 12, 100);

  // Clap layered with snare
  pattern = togglePatternStep(pattern, 'clap', 4, 80);
  pattern = togglePatternStep(pattern, 'clap', 12, 80);

  // Hi-hats - 8th notes with some open hats
  for (let i = 0; i < 16; i += 2) {
    if (i === 6 || i === 14) {
      pattern = togglePatternStep(pattern, 'hihat-open', i, 70);
    } else {
      pattern = togglePatternStep(pattern, 'hihat-closed', i, 60);
    }
  }

  pattern.name = '808 Beat';
  return pattern;
}

/**
 * Play drum pattern using audio-bridge.
 *
 * @param notes - Array of ScheduledNote from drumPatternToScheduledNotes
 * @param tempo - Tempo in BPM
 * @param onComplete - Callback when playback finishes
 */
export async function playDrumPattern(
  notes: ScheduledNote[],
  tempo: number = 120,
  onComplete?: () => void
): Promise<void> {
  // Initialize audio if needed
  if (!isAudioInitialized()) {
    await initAudio();
  }

  // Play the notes
  await playComposition(notes, {
    tempo,
    onComplete,
  });
}

/**
 * Demo patterns available for quick testing.
 */
export const DEMO_PATTERNS = {
  rock: createRockBeatPattern,
  electronic: createElectronicPattern,
} as const;
