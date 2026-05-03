import { drumPatternToScheduledNotes, getDrumKit } from 'music-engine';
import type { DrumPattern, ScheduledNote, Composition } from 'types';

/**
 * Merge drum-pattern notes into the existing scheduled notes array.
 * Skips muted tracks and patterns whose kit can't be resolved.
 * Mutates `notes` by pushing drum notes (each stamped with its trackId).
 */
export function mergeDrumPatterns(
  notes: ScheduledNote[],
  drumPatterns: Record<string, DrumPattern>,
  composition: Pick<Composition, 'tracks'>,
  tempo: number
): void {
  const maxEndTime = notes.reduce((max, n) => Math.max(max, n.startTime), 0);

  for (const [trackId, pattern] of Object.entries(drumPatterns)) {
    const kit = getDrumKit(pattern.kitId);
    if (!kit) continue;

    const track = composition.tracks.find((t) => t.id === trackId);
    if (track?.muted) continue;

    const patternDuration = pattern.bars * (240 / tempo);
    let repeatCount: number;
    if (pattern.loop === false) {
      repeatCount = 1;
    } else if (maxEndTime > 0) {
      repeatCount = Math.max(Math.ceil(maxEndTime / patternDuration), 1);
    } else {
      repeatCount = pattern.loopCount ?? 8;
    }

    const drumNotes = drumPatternToScheduledNotes(pattern, kit, 0, tempo, repeatCount);
    for (const n of drumNotes) {
      n.trackId = trackId;
    }
    notes.push(...drumNotes);
  }
}
