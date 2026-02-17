import type { VelocityCurve } from 'music-engine';

// Re-export pure velocity curve logic from shared music-engine module
export { applyVelocityCurve } from 'music-engine';
export type { VelocityCurve } from 'music-engine';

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
