import type { Note, Pitch, Duration } from 'types';

/**
 * Helper to create a Note with proper types.
 * This is a placeholder that will be expanded with full music engine functionality.
 */
export function createNote(
  id: string,
  pitch: Pitch,
  duration: Duration
): Note {
  return {
    type: 'note',
    id,
    pitch,
    duration,
  };
}

// Placeholder - will be expanded in Phase 2 (Music Data Model)
export const VERSION = '0.0.1';
