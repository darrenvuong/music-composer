/**
 * Pure utility functions for composition manipulation.
 * Extracted from useCompositionActions hook for testability and reuse
 * in non-React contexts (e.g., audio workers, CLI tools, server-side rendering).
 */
import type {
  Composition,
  ArticulationType,
  Dynamic,
  HairpinEvent,
  TempoEvent,
  Track,
  Note,
} from 'types';

/**
 * Type guard: true if `element` is a `Note` whose `tieEnd` flag is set.
 * A tie-end note is the second half of a tie — it doesn't trigger a new
 * attack; instead its duration is folded into the preceding tie-start note.
 *
 * Accepts any tagged element shape (NoteElement, MeasureElement, the partial
 * rest shape used by useScheduledNotes' lookahead) so callers don't need
 * extra coercions at the call site.
 */
export function isTieEndNote<T extends { type: string }>(
  element: T,
): element is T & Note & { tieEnd: true } {
  return element.type === 'note' && (element as unknown as Note).tieEnd === true;
}

/**
 * Apply articulation effects to duration and velocity.
 * Returns multipliers for duration and velocity adjustment.
 */
export function applyArticulations(
  articulations: ArticulationType[] | undefined
): { durationMultiplier: number; velocityBoost: number } {
  if (!articulations || articulations.length === 0) {
    return { durationMultiplier: 1.0, velocityBoost: 0 };
  }

  let durationMultiplier = 1.0;
  let velocityBoost = 0;

  for (const art of articulations) {
    switch (art) {
      case 'staccato':
        durationMultiplier = Math.min(durationMultiplier, 0.5);
        break;
      case 'staccatissimo':
        durationMultiplier = Math.min(durationMultiplier, 0.25);
        break;
      case 'accent':
        velocityBoost = Math.max(velocityBoost, 20);
        break;
      case 'tenuto':
        // Full duration, slight emphasis
        durationMultiplier = Math.max(durationMultiplier, 1.0);
        velocityBoost = Math.max(velocityBoost, 5);
        break;
      case 'marcato':
        // Accent + staccato
        durationMultiplier = Math.min(durationMultiplier, 0.5);
        velocityBoost = Math.max(velocityBoost, 25);
        break;
      case 'fermata':
        // Hold longer
        durationMultiplier = Math.max(durationMultiplier, 1.5);
        break;
    }
  }

  return { durationMultiplier, velocityBoost };
}

/**
 * Apply hairpin velocity interpolation.
 * Returns adjusted velocity if note is within a hairpin range.
 */
export function applyHairpinVelocity(
  noteBeat: number,
  baseVelocity: number,
  hairpinEvents: HairpinEvent[] | undefined,
  dynamicToVelocity: Record<Dynamic, number>
): number {
  if (!hairpinEvents || hairpinEvents.length === 0) return baseVelocity;

  // Find hairpin covering this note
  for (const hairpin of hairpinEvents) {
    if (noteBeat >= hairpin.startBeat && noteBeat <= hairpin.endBeat) {
      // Calculate interpolation position: 0.0 (start) to 1.0 (end)
      const duration = hairpin.endBeat - hairpin.startBeat;
      if (duration <= 0) continue;

      const position = (noteBeat - hairpin.startBeat) / duration;

      if (hairpin.direction === 'crescendo') {
        // Crescendo: start at baseVelocity, increase to target
        const targetVelocity = hairpin.targetDynamic
          ? dynamicToVelocity[hairpin.targetDynamic]
          : Math.min(127, baseVelocity + 40); // Default: increase by 40
        return Math.round(baseVelocity + (targetVelocity - baseVelocity) * position);
      } else {
        // Diminuendo: start at baseVelocity, decrease to target
        const targetVelocity = hairpin.targetDynamic
          ? dynamicToVelocity[hairpin.targetDynamic]
          : Math.max(20, baseVelocity - 40); // Default: decrease by 40
        return Math.round(baseVelocity + (targetVelocity - baseVelocity) * position);
      }
    }
  }

  return baseVelocity;
}

/**
 * Build a tempo map for converting beats to time.
 * Returns a function that converts beat position to time in seconds.
 */
export function buildBeatToTimeConverter(
  baseTempo: number,
  tempoEvents: TempoEvent[] = []
): (beat: number) => number {
  // Sort tempo events by beat
  const sortedEvents = [...tempoEvents]
    .filter(e => e.tempo !== undefined)
    .sort((a, b) => a.beat - b.beat);

  if (sortedEvents.length === 0) {
    // No tempo changes - use simple calculation
    return (beat: number) => (beat * 60) / baseTempo;
  }

  // Build tempo segments: each segment has a start beat, start time, and tempo
  interface TempoSegment {
    startBeat: number;
    startTime: number;
    tempo: number;
  }

  const segments: TempoSegment[] = [
    { startBeat: 0, startTime: 0, tempo: baseTempo }
  ];

  let currentTime = 0;
  let currentBeat = 0;
  let currentTempo = baseTempo;

  for (const event of sortedEvents) {
    // Calculate time elapsed from previous segment to this tempo change
    const beatDelta = event.beat - currentBeat;
    const timeDelta = (beatDelta * 60) / currentTempo;
    currentTime += timeDelta;
    currentBeat = event.beat;
    currentTempo = event.tempo!;

    segments.push({
      startBeat: currentBeat,
      startTime: currentTime,
      tempo: currentTempo,
    });
  }

  // Return converter function
  return (beat: number): number => {
    // Find the segment this beat falls into
    let segment = segments[0];
    for (let i = segments.length - 1; i >= 0; i--) {
      if (beat >= segments[i].startBeat) {
        segment = segments[i];
        break;
      }
    }

    // Calculate time within this segment
    const beatInSegment = beat - segment.startBeat;
    const timeInSegment = (beatInSegment * 60) / segment.tempo;
    return segment.startTime + timeInSegment;
  };
}

/**
 * Get the editing target for operations based on selected track and composition state.
 * Returns track, part, and voice IDs for the current editing context.
 */
export function getEditingTarget(
  composition: Composition | null,
  selectedTrackId: string | null,
  selectedStaveIndex: number,
  selectedVoiceIndex: number
): {
  track: Track;
  partId: string;
  voiceId: string;
} | null {
  if (!composition) return null;

  // Resolve track - use selected or default to first
  // Also fall back to first track if selected track no longer exists
  let track = selectedTrackId
    ? composition.tracks.find((t) => t.id === selectedTrackId)
    : null;
  if (!track) {
    track = composition.tracks[0];
  }
  if (!track) return null;

  // Try staves first (new structure), fallback to parts (legacy)
  if (track.staves && track.staves.length > 0) {
    const stave = track.staves[selectedStaveIndex] ?? track.staves[0];
    const voice = stave.voices[selectedVoiceIndex] ?? stave.voices[0];
    return {
      track,
      partId: stave.id, // Use stave ID in place of part ID for new structure
      voiceId: voice.id,
    };
  }

  // Legacy parts structure
  const part = track.parts[0];
  if (!part) return null;
  const voice = part.voices[selectedVoiceIndex] ?? part.voices[0];
  if (!voice) return null;

  return {
    track,
    partId: part.id,
    voiceId: voice.id,
  };
}

/**
 * Find a voice within a track, trying staves first then falling back to parts.
 * Consolidates the stave/part fallback pattern used in element operations.
 */
export function getVoiceFromTrack(
  track: Track,
  partId: string,
  voiceId: string
) {
  const stave = track.staves?.find((s) => s.id === partId);
  if (stave) {
    return stave.voices.find((v) => v.id === voiceId);
  }
  const part = track.parts.find((p) => p.id === partId);
  return part?.voices.find((v) => v.id === voiceId);
}
