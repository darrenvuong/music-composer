import type { DrumPattern, DrumKit, ScheduledNote, StepsPerBar } from 'types';
import { midiToPitch } from '../pitchUtils';

/**
 * Convert a drum pattern to scheduled notes for playback.
 *
 * @param pattern - The drum pattern to convert
 * @param kit - The drum kit (provides MIDI note mappings)
 * @param startBeat - Beat position where pattern starts
 * @param tempo - Tempo in BPM (needed for timing calculation)
 * @param repeatCount - Number of times to repeat the pattern (default 1)
 * @returns Array of ScheduledNote for playback
 */
export function drumPatternToScheduledNotes(
  pattern: DrumPattern,
  kit: DrumKit,
  startBeat: number,
  tempo: number,
  repeatCount: number = 1
): ScheduledNote[] {
  const notes: ScheduledNote[] = [];
  const totalSteps = pattern.stepsPerBar * pattern.bars;
  // Duration of one step in seconds
  const stepDuration = (60 / tempo) * (4 / pattern.stepsPerBar);
  const patternDuration = totalSteps * stepDuration;

  for (let rep = 0; rep < repeatCount; rep++) {
    const repOffset = rep * patternDuration;
    const idSuffix = rep > 0 ? `-rep${rep}` : '';

    // Iterate through grid
    for (const [soundId, steps] of Object.entries(pattern.grid)) {
      const sound = kit.sounds.find((s) => s.id === soundId);
      if (!sound) continue;

      for (const [stepIndexStr, velocity] of Object.entries(steps)) {
        const stepIndex = parseInt(stepIndexStr, 10);
        if (velocity === 0 || stepIndex < 0 || stepIndex >= totalSteps) continue;

        const noteStartTime = startBeat + repOffset + stepIndex * stepDuration;

        notes.push({
          id: `${pattern.id}-${soundId}-${stepIndex}${idSuffix}`,
          pitch: midiToPitch(sound.midiNote),
          startTime: noteStartTime,
          duration: { numerator: 1, denominator: pattern.stepsPerBar },
          velocity,
        });
      }
    }
  }

  return notes.sort((a, b) => a.startTime - b.startTime);
}

/**
 * Create an empty drum pattern.
 */
export function createEmptyPattern(
  kitId: string,
  stepsPerBar: StepsPerBar = 16,
  bars: number = 1
): DrumPattern {
  return {
    id: crypto.randomUUID(),
    name: 'New Pattern',
    stepsPerBar,
    bars,
    grid: {},
    kitId,
    loop: true,
  };
}

/**
 * Toggle a step in a drum pattern.
 * Returns a new pattern with the step toggled.
 */
export function togglePatternStep(
  pattern: DrumPattern,
  soundId: string,
  stepIndex: number,
  velocity: number = 100
): DrumPattern {
  const newGrid = { ...pattern.grid };
  const soundSteps = { ...(newGrid[soundId] || {}) };

  if (soundSteps[stepIndex] && soundSteps[stepIndex] > 0) {
    // Turn off
    delete soundSteps[stepIndex];
  } else {
    // Turn on
    soundSteps[stepIndex] = velocity;
  }

  newGrid[soundId] = soundSteps;

  return { ...pattern, grid: newGrid };
}
