/**
 * Hook providing composition manipulation actions.
 * Shared between web and mobile apps.
 */
import { useCallback } from 'react';
import { useCompositionStore, useEditorStore } from '../store';
import { createNote, createRest, createChord, createMeasure } from '../factories';
import { addDurations, durationToSeconds } from '../duration';
import { DYNAMIC_TO_VELOCITY } from '../constants';
import { getChordPitches, isMeasureFull } from '../musicTheory';
import type { ChordType } from '../musicTheory';
import type {
  Pitch,
  Duration,
  Note,
  Chord,
  Dynamic,
  ArticulationType,
  PedalEvent,
  VolumeEvent,
  NoteElement,
  GraceNote,
  MeasureElement,
  Measure,
  Tuplet,
  TempoEvent,
  HairpinEvent,
  ScheduledNote,
  Track,
} from 'types';

/**
 * Apply articulation effects to duration and velocity.
 * Returns multipliers for duration and velocity adjustment.
 */
function applyArticulations(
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
function applyHairpinVelocity(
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
function buildBeatToTimeConverter(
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
function getEditingTarget(
  composition: ReturnType<typeof useCompositionStore.getState>['composition'],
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
 * Hook providing composition manipulation actions.
 */
export function useCompositionActions() {
  const composition = useCompositionStore((state) => state.composition);
  const addElement = useCompositionStore((state) => state.addElement);
  const updateElement = useCompositionStore((state) => state.updateElement);
  const removeElement = useCompositionStore((state) => state.removeElement);
  const addMeasure = useCompositionStore((state) => state.addMeasure);

  // Get editing context from editor store
  // Note: We read trackId via hook for dependency tracking, but stave/voice
  // are read directly from the store inside appendElement to avoid stale
  // closures when the stave changes and a note is added in the same click.
  const selectedTrackId = useEditorStore((state) => state.selectedTrackId);

  /**
   * Add a note, rest, or chord to the end of the composition.
   * Automatically creates a new measure if the current one is full.
   * Uses the selected track from editorStore, defaulting to first track if none selected.
   */
  const appendElement = useCallback(
    (
      pitch: Pitch,
      duration: Duration,
      options: { isRest?: boolean; chordType?: ChordType } = {}
    ) => {
      if (!composition) return;

      const { isRest = false, chordType = 'none' } = options;

      // Read stave/voice indices directly from the store to get the latest
      // values, avoiding stale closures when stave selection and note addition
      // happen in the same click event.
      const { selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      // Get editing target based on selected track
      const target = getEditingTarget(
        composition,
        selectedTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      // Find the voice to get measures - try staves first, then fall back to parts
      // This allows both new code (stave IDs) and legacy code (part IDs) to work
      let voice;
      const stave = track.staves?.find((s) => s.id === partId);
      if (stave) {
        voice = stave.voices.find((v) => v.id === voiceId);
      } else {
        // Fall back to parts structure
        const part = track.parts.find((p) => p.id === partId);
        voice = part?.voices.find((v) => v.id === voiceId);
      }
      if (!voice) return;

      // Get or create the last measure
      let measure = voice.measures[voice.measures.length - 1];

      if (!measure || isMeasureFull(measure.elements, composition.timeSignature)) {
        const newMeasure = createMeasure(voice.measures.length + 1);
        addMeasure(track.id, partId, voiceId, newMeasure);
        measure = newMeasure;
      }

      // Create the element
      let element;
      if (isRest) {
        element = createRest(duration);
      } else if (chordType !== 'none') {
        const chordPitches = getChordPitches(pitch, chordType);
        element = createChord(
          chordPitches.map((p) => ({ pitch: p })),
          duration
        );
      } else {
        element = createNote(pitch, duration);
      }

      addElement(track.id, partId, voiceId, measure.id, element);
    },
    [composition, addElement, addMeasure, selectedTrackId]
  );

  /**
   * Build scheduled notes for playback from the composition.
   * Handles ties (merged into single notes), dynamics, and articulations.
   * If notes have startBeat (from MIDI), use that for timing.
   * Otherwise, fall back to sequential timing based on duration.
   * Supports multi-track: iterates all tracks and includes trackId in each note.
   * Each voice within a track is processed independently with its own time tracking,
   * so grand staff (treble + bass) plays simultaneously.
   */
  const getScheduledNotes = useCallback((): ScheduledNote[] => {
    if (!composition) return [];

    const tempo = composition.tempo ?? 120;
    const scheduledNotes: ScheduledNote[] = [];

    // Build beat-to-time converter that handles tempo changes
    const beatToTime = buildBeatToTimeConverter(tempo, composition.tempoEvents);

    // Helper to process a single voice's measures
    const processVoiceMeasures = (
      measures: Measure[],
      trackId: string,
      hasStartBeatData: boolean
    ) => {
      if (measures.length === 0) return;

      let currentTime = 0;
      let currentDynamic: Dynamic = 'mf'; // Default dynamic

      // Flatten all elements for tie lookahead (including tuplet contents)
      const allElements: Array<{ element: Note | Chord | { type: 'rest'; duration: Duration }; measureIndex: number; tupletRatio?: { actual: number; normal: number } }> = [];
      measures.forEach((measure, measureIndex) => {
        for (const element of measure.elements) {
          if (element.type === 'tuplet') {
            // Flatten tuplet - add each inner element with the tuplet ratio for duration adjustment
            const tuplet = element as { type: 'tuplet'; ratio: { actual: number; normal: number }; elements: NoteElement[] };
            for (const tupletEl of tuplet.elements) {
              if (tupletEl.type === 'note' || tupletEl.type === 'chord' || tupletEl.type === 'rest') {
                allElements.push({
                  element: tupletEl as Note | Chord | { type: 'rest'; duration: Duration },
                  measureIndex,
                  tupletRatio: tuplet.ratio,
                });
              }
            }
          } else if (element.type === 'note' || element.type === 'chord' || element.type === 'rest') {
            allElements.push({ element: element as Note | Chord | { type: 'rest'; duration: Duration }, measureIndex });
          }
        }
      });

      for (let i = 0; i < allElements.length; i++) {
        const { element, tupletRatio } = allElements[i];

        // Calculate effective duration (apply tuplet ratio if present)
        // Triplet: 3 notes in time of 2, so each note is 2/3 of written duration
        const getEffectiveDuration = (dur: Duration): number => {
          const baseDuration = durationToSeconds(dur, tempo);
          if (tupletRatio) {
            return baseDuration * (tupletRatio.normal / tupletRatio.actual);
          }
          return baseDuration;
        };

        // Skip tieEnd notes - they don't produce a new attack
        if (element.type === 'note' && element.tieEnd) {
          // Still advance time for non-startBeat mode
          if (!hasStartBeatData) {
            currentTime += getEffectiveDuration(element.duration);
          }
          continue;
        }

        // Update current dynamic if this element has one
        if ('dynamic' in element && element.dynamic) {
          currentDynamic = element.dynamic;
        }

        // Calculate start time (using tempo map for accurate timing with tempo changes)
        const startTime = hasStartBeatData && 'startBeat' in element && element.startBeat !== undefined
          ? beatToTime(element.startBeat)
          : currentTime;

        if (element.type === 'note') {
          const note = element as Note;

          // Schedule grace notes if present (play just before main note)
          if (note.graceNotes && note.graceNotes.length > 0) {
            // Grace notes steal time from the main note
            // Calculate total grace note time based on actual durations
            const quarterNoteSecs = 60 / tempo;
            const wholeNoteSecs = quarterNoteSecs * 4;

            // Calculate duration in seconds for each grace note
            const graceNoteDurations = note.graceNotes.map(gn => {
              // Use provided duration or default to 1/16 note
              const dur = gn.duration ?? { numerator: 1, denominator: 16 };
              return (dur.numerator / dur.denominator) * wholeNoteSecs;
            });

            const totalGraceTime = graceNoteDurations.reduce((sum, d) => sum + d, 0);

            // Schedule each grace note with its actual duration
            let graceTimeOffset = 0;
            note.graceNotes.forEach((gn: GraceNote, gnIndex: number) => {
              const graceStartTime = startTime - totalGraceTime + graceTimeOffset;
              const gnDuration = gn.duration ?? { numerator: 1, denominator: 16 };

              scheduledNotes.push({
                pitch: gn.pitch,
                duration: gnDuration,
                startTime: Math.max(0, graceStartTime), // Don't go negative
                id: `${note.id}-grace-${gnIndex}`,
                velocity: Math.max(40, (note.velocity ?? DYNAMIC_TO_VELOCITY[currentDynamic]) - 15), // Slightly softer
                trackId,
              });

              graceTimeOffset += graceNoteDurations[gnIndex];
            });
          }

          // Calculate total duration including tied notes using precise fraction arithmetic
          let totalDuration = { ...note.duration };
          if (note.tieStart) {
            // Look ahead for tied notes and sum durations
            let j = i + 1;
            while (j < allElements.length) {
              const nextEl = allElements[j].element;
              if (nextEl.type === 'note' && nextEl.tieEnd) {
                // Add tied note's duration using Fraction.js for precision
                totalDuration = addDurations(totalDuration, nextEl.duration);
                if (nextEl.tieStart) {
                  // Chain continues
                  j++;
                } else {
                  break;
                }
              } else {
                break;
              }
            }
          }

          // Calculate velocity from dynamic or explicit velocity
          let velocity = note.velocity ?? DYNAMIC_TO_VELOCITY[currentDynamic];

          // Apply articulations
          const { durationMultiplier, velocityBoost } = applyArticulations(note.articulations);
          velocity = Math.min(127, velocity + velocityBoost);

          // Apply hairpin velocity interpolation (based on beat position)
          const noteBeat = 'startBeat' in note && note.startBeat !== undefined
            ? note.startBeat
            : startTime * tempo / 60; // Convert time back to approximate beat
          velocity = applyHairpinVelocity(noteBeat, velocity, composition.hairpinEvents, DYNAMIC_TO_VELOCITY);

          // Apply duration multiplier (for staccato, etc.)
          const adjustedDuration: Duration = {
            numerator: totalDuration.numerator * durationMultiplier,
            denominator: totalDuration.denominator,
          };

          // Calculate durationSeconds from durationTicks if available (preserves exact MIDI timing)
          let durationSeconds: number | undefined;
          if (note.durationTicks !== undefined && note.ppq !== undefined) {
            const durationInBeats = note.durationTicks / note.ppq;
            // Use base tempo for tick-based duration (tempo changes affect timing, not note length)
            durationSeconds = (durationInBeats * 60) / tempo * durationMultiplier;
          }

          scheduledNotes.push({
            pitch: note.pitch,
            duration: adjustedDuration,
            startTime,
            id: note.id,
            velocity,
            durationSeconds,
            trackId,
          });
        } else if (element.type === 'chord') {
          const chord = element as Chord;

          // Calculate velocity from dynamic or explicit velocity
          let velocity = chord.velocity ?? DYNAMIC_TO_VELOCITY[currentDynamic];

          // Apply articulations
          const { durationMultiplier, velocityBoost } = applyArticulations(chord.articulations);
          velocity = Math.min(127, velocity + velocityBoost);

          // Apply hairpin velocity interpolation (based on beat position)
          const chordBeat = 'startBeat' in chord && chord.startBeat !== undefined
            ? chord.startBeat
            : startTime * tempo / 60; // Convert time back to approximate beat
          velocity = applyHairpinVelocity(chordBeat, velocity, composition.hairpinEvents, DYNAMIC_TO_VELOCITY);

          const adjustedDuration: Duration = {
            numerator: chord.duration.numerator * durationMultiplier,
            denominator: chord.duration.denominator,
          };

          // Calculate durationSeconds from durationTicks if available (preserves exact MIDI timing)
          let durationSeconds: number | undefined;
          if (chord.durationTicks !== undefined && chord.ppq !== undefined) {
            const durationInBeats = chord.durationTicks / chord.ppq;
            // Use base tempo for tick-based duration (tempo changes affect timing, not note length)
            durationSeconds = (durationInBeats * 60) / tempo * durationMultiplier;
          }

          for (const chordNote of chord.notes) {
            scheduledNotes.push({
              pitch: chordNote.pitch,
              duration: adjustedDuration,
              startTime,
              id: chord.id,
              velocity,
              durationSeconds,
              trackId,
            });
          }
        }

        // Advance currentTime if not using startBeat mode (apply tuplet ratio)
        if (!hasStartBeatData && (element.type === 'note' || element.type === 'rest' || element.type === 'chord')) {
          currentTime += getEffectiveDuration(element.duration);
        }
      }
    };

    // Process each track
    for (const track of composition.tracks) {
      // Get all voices from track - supports both staves (new) and parts (legacy)
      // Each voice is processed independently with its own time tracking
      const voices: { measures: Measure[] }[] = [];

      if (track.staves && track.staves.length > 0) {
        // New staves structure - each stave can have multiple voices
        for (const stave of track.staves) {
          for (const voice of stave.voices) {
            voices.push(voice);
          }
        }
      } else if (track.parts) {
        // Legacy parts structure
        for (const part of track.parts) {
          for (const voice of part.voices) {
            voices.push(voice);
          }
        }
      }

      if (voices.length === 0) continue;

      // Check if any voice has startBeat data (MIDI timing mode)
      const hasStartBeatData = voices.some(voice =>
        voice.measures.some((m: Measure) =>
          m.elements.some((e: MeasureElement) => 'startBeat' in e && (e as Note | Chord).startBeat !== undefined)
        )
      );

      // Process each voice independently - this ensures grand staff plays simultaneously
      for (const voice of voices) {
        processVoiceMeasures(voice.measures, track.id, hasStartBeatData);
      }
    }

    return scheduledNotes;
  }, [composition]);

  /**
   * Get pedal events from the composition.
   */
  const getPedalEvents = useCallback((): PedalEvent[] => {
    return composition?.pedalEvents ?? [];
  }, [composition]);

  /**
   * Get volume/expression events from the composition.
   */
  const getVolumeEvents = useCallback((): VolumeEvent[] => {
    return composition?.volumeEvents ?? [];
  }, [composition]);

  /**
   * Get hairpin events from the composition.
   */
  const getHairpinEvents = useCallback((): HairpinEvent[] => {
    return composition?.hairpinEvents ?? [];
  }, [composition]);

  /**
   * Update an element by its ID.
   * Searches through all measures in the selected track to find the element and applies the updater.
   * Uses the selected track from editorStore, defaulting to first track if none selected.
   */
  const updateElementById = useCallback(
    (elementId: string, updater: (element: MeasureElement) => MeasureElement) => {
      if (!composition) return;

      const { selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      // Get editing target based on selected track
      const target = getEditingTarget(
        composition,
        selectedTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      // Find the voice to get measures - try staves first, then fall back to parts
      // This allows both new code (stave IDs) and legacy code (part IDs) to work
      let voice;
      const stave = track.staves?.find((s) => s.id === partId);
      if (stave) {
        voice = stave.voices.find((v) => v.id === voiceId);
      } else {
        // Fall back to parts structure
        const part = track.parts.find((p) => p.id === partId);
        voice = part?.voices.find((v) => v.id === voiceId);
      }
      if (!voice) return;

      // Find the measure containing this element
      for (const measure of voice.measures) {
        const elementIndex = measure.elements.findIndex((el) => el.id === elementId);
        if (elementIndex !== -1) {
          updateElement(track.id, partId, voiceId, measure.id, elementId, updater);
          return;
        }
        // Also check inside tuplets
        for (const el of measure.elements) {
          if (el.type === 'tuplet') {
            const tuplet = el as Tuplet;
            const tupletElementIndex = tuplet.elements.findIndex((te) => te.id === elementId);
            if (tupletElementIndex !== -1) {
              // Update the tuplet by updating the inner element
              updateElement(
                track.id,
                partId,
                voiceId,
                measure.id,
                el.id,
                (tupletEl): MeasureElement => {
                  const t = tupletEl as Tuplet;
                  return {
                    ...t,
                    elements: t.elements.map((te) =>
                      te.id === elementId ? (updater(te) as NoteElement) : te
                    ),
                  } as Tuplet;
                }
              );
              return;
            }
          }
        }
      }
    },
    [composition, updateElement, selectedTrackId]
  );

  /**
   * Delete an element by its ID.
   * Searches through all measures in the selected track to find and remove the element.
   */
  const deleteElementById = useCallback(
    (elementId: string) => {
      if (!composition) return;

      const { selectedStaveIndex, selectedVoiceIndex } = useEditorStore.getState();

      const target = getEditingTarget(
        composition,
        selectedTrackId,
        selectedStaveIndex,
        selectedVoiceIndex
      );
      if (!target) return;

      const { track, partId, voiceId } = target;

      let voice;
      const stave = track.staves?.find((s) => s.id === partId);
      if (stave) {
        voice = stave.voices.find((v) => v.id === voiceId);
      } else {
        const part = track.parts.find((p) => p.id === partId);
        voice = part?.voices.find((v) => v.id === voiceId);
      }
      if (!voice) return;

      for (const measure of voice.measures) {
        const found = measure.elements.some((el) => el.id === elementId);
        if (found) {
          removeElement(track.id, partId, voiceId, measure.id, elementId);
          return;
        }
        // Also check inside tuplets
        for (const el of measure.elements) {
          if (el.type === 'tuplet') {
            const tuplet = el as Tuplet;
            if (tuplet.elements.some((te) => te.id === elementId)) {
              // Remove the note from the tuplet by updating it
              updateElement(
                track.id,
                partId,
                voiceId,
                measure.id,
                el.id,
                (tupletEl): MeasureElement => {
                  const t = tupletEl as Tuplet;
                  return {
                    ...t,
                    elements: t.elements.filter((te) => te.id !== elementId),
                  } as Tuplet;
                }
              );
              return;
            }
          }
        }
      }
    },
    [composition, removeElement, updateElement, selectedTrackId]
  );

  return {
    composition,
    appendElement,
    getScheduledNotes,
    getPedalEvents,
    getVolumeEvents,
    getHairpinEvents,
    updateElementById,
    deleteElementById,
  };
}
