/**
 * Velocity curve types for dynamic response.
 * - linear: Direct mapping (default MIDI behavior)
 * - square: x^2 curve, empirically common in synthesizers, feels musical
 * - logarithmic: Subtle compression at high velocities
 */
export type VelocityCurve = 'linear' | 'square' | 'logarithmic';

/**
 * Apply velocity curve transformation.
 *
 * @param velocity - Input velocity 0-127
 * @param curve - Curve type (default: 'square' for musical feel)
 * @returns Transformed velocity 0-127
 */
export function applyVelocityCurve(
  velocity: number,
  curve: VelocityCurve = 'square'
): number {
  // Normalize to 0-1
  const normalized = Math.max(0, Math.min(127, velocity)) / 127;

  let transformed: number;
  switch (curve) {
    case 'linear':
      transformed = normalized;
      break;
    case 'square':
      // x^2 - commonly used, feels musical
      // Soft notes become softer, loud notes stay loud
      transformed = normalized * normalized;
      break;
    case 'logarithmic':
      // Subtle compression at high velocities
      // log10(1 + 9x) / log10(10) maps 0->0, 1->1 with compression
      transformed = Math.log10(1 + 9 * normalized) / Math.log10(10);
      break;
    default:
      transformed = normalized;
  }

  return Math.round(transformed * 127);
}

// Default curve setting (can be changed at runtime)
let currentCurve: VelocityCurve = 'square';

/**
 * Get the current velocity curve setting.
 */
export function getVelocityCurve(): VelocityCurve {
  return currentCurve;
}

/**
 * Set the velocity curve for all future playback.
 */
export function setVelocityCurve(curve: VelocityCurve): void {
  currentCurve = curve;
}
