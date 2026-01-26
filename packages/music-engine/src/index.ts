import type { Note } from 'types';

export function createNote(pitch: string, duration: number): Note {
  return { pitch, duration };
}

// Placeholder - will be expanded in Phase 2 (Music Data Model)
export const VERSION = '0.0.1';
