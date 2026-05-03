/**
 * Hook for building scheduled notes from the composition for playback.
 * Handles ties, dynamics, articulations, tuplets, grace notes, and tempo changes.
 * Supports multi-track playback where each voice is processed independently.
 */
import { useCallback } from 'react';
import { useCompositionStore } from '../store';
import { addDurations, durationToSeconds } from '../duration';
import { DYNAMIC_TO_VELOCITY, DEFAULT_TEMPO } from '../constants';
import {
  applyArticulations,
  applyHairpinVelocity,
  buildBeatToTimeConverter,
  isTieEndNote,
} from '../compositionUtils';
import type {
  Note,
  Chord,
  Dynamic,
  Duration,
  GraceNote,
  NoteElement,
  MeasureElement,
  Measure,
  ScheduledNote,
} from 'types';

export function useScheduledNotes() {
  const composition = useCompositionStore((state) => state.composition);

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

    const tempo = composition.tempo ?? DEFAULT_TEMPO;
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
        if (isTieEndNote(element)) {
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
              if (isTieEndNote(nextEl)) {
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

  return { getScheduledNotes };
}
