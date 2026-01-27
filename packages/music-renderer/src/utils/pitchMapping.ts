import type { Stave } from 'vexflow';
import type { Pitch } from 'types';

// Pitch step order for calculations
const STEPS: Array<Pitch['step']> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/**
 * Result of converting touch Y to pitch.
 */
export interface TouchToPitchResult {
  /** Staff line number (0 = top line, positive = lower, negative = ledger above) */
  line: number;
  /** Converted pitch */
  pitch: Pitch;
  /** Y coordinate snapped to nearest line or space */
  snapY: number;
}

/**
 * Convert touch Y coordinate to pitch on staff.
 * Uses VexFlow stave methods for accurate line mapping.
 *
 * @param touchY - Absolute Y coordinate of touch in context coordinate system
 * @param stave - VexFlow Stave instance (knows its own position)
 * @param _staveY - Unused, kept for API compatibility
 * @param clef - 'treble' or 'bass'
 */
export function touchYToPitch(
  touchY: number,
  stave: Stave,
  _staveY: number,
  clef: 'treble' | 'bass' = 'treble'
): TouchToPitchResult {
  // VexFlow's getLineForY expects absolute Y and knows the stave's position
  // No need to adjust - just pass touchY directly
  const rawLine = stave.getLineForY(touchY);

  // Snap to nearest line or space (0.5 increments)
  // Lines: 0, 1, 2, 3, 4 (top to bottom)
  // Spaces: 0.5, 1.5, 2.5, 3.5
  const line = Math.round(rawLine * 2) / 2;

  // Convert line to pitch
  const pitch = lineToPitch(line, clef);

  // Calculate snapped Y for visual feedback
  // getYForLine returns absolute Y in context coordinate system
  const snapY = stave.getYForLine(line);

  return { line, pitch, snapY };
}

/**
 * Convert staff line number to pitch.
 *
 * Treble clef:
 * - Line 0 (top) = F5
 * - Line 1 = D5
 * - Line 2 (middle) = B4
 * - Line 3 = G4
 * - Line 4 (bottom) = E4
 *
 * Bass clef:
 * - Line 0 (top) = A3
 * - Line 1 = F3
 * - Line 2 (middle) = D3
 * - Line 3 = B2
 * - Line 4 (bottom) = G2
 */
export function lineToPitch(line: number, clef: 'treble' | 'bass'): Pitch {
  // Reference pitches for line 0 (top line)
  const trebleTop: Pitch = { step: 'F', octave: 5 };
  const bassTop: Pitch = { step: 'A', octave: 3 };

  const basePitch = clef === 'treble' ? trebleTop : bassTop;

  // Each line/space step is one diatonic step down
  // line 0 = base, line 0.5 = one step down, line 1 = two steps down
  const stepsDown = Math.round(line * 2); // Convert to half-steps for lines AND spaces

  return adjustPitchBySteps(basePitch, -stepsDown);
}

/**
 * Convert pitch to staff line number (inverse of lineToPitch).
 */
export function pitchToLine(pitch: Pitch, clef: 'treble' | 'bass'): number {
  const trebleTop: Pitch = { step: 'F', octave: 5 };
  const bassTop: Pitch = { step: 'A', octave: 3 };

  const basePitch = clef === 'treble' ? trebleTop : bassTop;

  // Calculate steps from base to pitch
  const steps = pitchDifference(basePitch, pitch);

  // Convert steps to line number
  return -steps / 2;
}

/**
 * Adjust a pitch by a number of diatonic steps.
 * Positive steps = higher pitch, negative = lower pitch.
 */
function adjustPitchBySteps(pitch: Pitch, steps: number): Pitch {
  const currentIndex = STEPS.indexOf(pitch.step);
  let newIndex = currentIndex + steps;
  let octaveAdjust = 0;

  // Handle octave wrapping
  while (newIndex < 0) {
    newIndex += 7;
    octaveAdjust--;
  }
  while (newIndex >= 7) {
    newIndex -= 7;
    octaveAdjust++;
  }

  return {
    step: STEPS[newIndex],
    octave: pitch.octave + octaveAdjust,
  };
}

/**
 * Calculate diatonic step difference between two pitches.
 * Returns positive if pitch2 is higher than pitch1.
 */
function pitchDifference(pitch1: Pitch, pitch2: Pitch): number {
  const index1 = STEPS.indexOf(pitch1.step);
  const index2 = STEPS.indexOf(pitch2.step);

  const octaveDiff = pitch2.octave - pitch1.octave;
  const stepDiff = index2 - index1;

  return octaveDiff * 7 + stepDiff;
}

/**
 * Check if a pitch is within standard staff range (no ledger lines needed).
 */
export function isWithinStaffRange(pitch: Pitch, clef: 'treble' | 'bass'): boolean {
  const line = pitchToLine(pitch, clef);
  return line >= 0 && line <= 4;
}

/**
 * Get the number of ledger lines needed for a pitch.
 * Positive = below staff, negative = above staff.
 */
export function ledgerLinesNeeded(pitch: Pitch, clef: 'treble' | 'bass'): number {
  const line = pitchToLine(pitch, clef);
  if (line < 0) {
    return Math.floor(line); // Ledger lines above
  } else if (line > 4) {
    return Math.ceil(line - 4); // Ledger lines below
  }
  return 0;
}
