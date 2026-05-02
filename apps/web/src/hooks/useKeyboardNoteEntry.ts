import { useEffect, useRef, useCallback } from 'react';
import {
  useEditorStore,
  useCompositionStore,
  pitchToMidi,
  applyDot,
  DURATION_OPTIONS,
} from 'music-engine';
import type { Pitch, Duration } from 'types';
import type { ChordType } from 'music-engine';

/** Note step letters mapped from key presses */
const KEY_TO_STEP: Record<string, Pitch['step']> = {
  a: 'A', b: 'B', c: 'C', d: 'D', e: 'E', f: 'F', g: 'G',
};

/** Number keys mapped to duration options (1=whole through 5=sixteenth) */
const KEY_TO_DURATION: Record<string, Duration> = {
  '1': DURATION_OPTIONS[0].value,  // whole
  '2': DURATION_OPTIONS[1].value,  // half
  '3': DURATION_OPTIONS[2].value,  // quarter
  '4': DURATION_OPTIONS[3].value,  // eighth
  '5': DURATION_OPTIONS[4].value,  // sixteenth
};

interface KeyboardNoteEntryActions {
  onNoteEntry: (pitch: Pitch, duration: Duration, options?: { chordType?: ChordType }) => void;
  onRestEntry: (duration: Duration) => void;
  onPlayNote: (pitch: Pitch, duration: Duration) => void;
  onOctaveShift: (direction: 1 | -1) => void;
}

/**
 * Resolve the octave for a new note based on proximity to the last entered note.
 * Picks the octave that minimizes the interval (within a tritone / 6 semitones).
 * Falls back to the default octave when there is no previous note.
 */
function inferOctave(step: Pitch['step'], alter: number, lastPitch: Pitch | null, defaultOctave: number): number {
  if (!lastPitch) return defaultOctave;

  const lastMidi = pitchToMidi(lastPitch);

  // Try the same octave as the last note, plus one above and one below
  const candidates = [lastPitch.octave - 1, lastPitch.octave, lastPitch.octave + 1];
  let bestOctave = lastPitch.octave;
  let bestDistance = Infinity;

  for (const oct of candidates) {
    const midi = pitchToMidi({ step, octave: oct, alter: alter as Pitch['alter'] });
    const distance = Math.abs(midi - lastMidi);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestOctave = oct;
    }
  }

  return bestOctave;
}

/**
 * Keyboard-driven note entry for step-time input.
 *
 * This hook is completely independent from the mouse-click input path.
 * Both paths converge at appendElement() but all input logic (octave inference,
 * accidental modifiers, chord building) lives only here.
 *
 * Keys:
 *   A-G        — enter a note at that pitch
 *   R          — enter a rest
 *   1-5        — select duration (whole, half, quarter, eighth, sixteenth)
 *   .          — toggle dotted
 *   +/=        — set accidental modifier to sharp
 *   -          — set accidental modifier to flat
 *   0          — set accidental modifier to natural
 *   Shift+A-G  — enter a major chord at that root
 *   Alt+A-G    — add a pitch on top of the last note (custom chord voicing)
 *   Shift+Up   — shift last entered note up one octave
 *   Shift+Down — shift last entered note down one octave
 */
export function useKeyboardNoteEntry({
  onNoteEntry,
  onRestEntry,
  onPlayNote,
  onOctaveShift,
}: KeyboardNoteEntryActions) {
  const abortRef = useRef<AbortController | null>(null);

  // Pending accidental: applied to the next note entered, then cleared
  const pendingAccidentalRef = useRef<number>(0); // -1 flat, 0 natural, 1 sharp

  // Last entered pitch for octave inference
  const lastPitchRef = useRef<Pitch | null>(null);

  // Default octave (middle of treble clef range)
  const defaultOctave = 4;

  const getEffectiveDuration = useCallback((): Duration => {
    const { selectedDuration, isDotted } = useEditorStore.getState();
    return isDotted ? applyDot(selectedDuration) : selectedDuration;
  }, []);

  useEffect(() => {
    abortRef.current = new AbortController();

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when typing in input/textarea
      const active = document.activeElement;
      const isEditable =
        active?.tagName === 'INPUT' ||
        active?.tagName === 'TEXTAREA' ||
        (active as HTMLElement)?.isContentEditable;
      if (isEditable) return;

      // Don't intercept Ctrl/Cmd shortcuts (those belong to useKeyboardShortcuts)
      if (e.ctrlKey || e.metaKey) return;

      const key = e.key.toLowerCase();

      // --- Stave toggle: Tab ---
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey) {
        const composition = useCompositionStore.getState().composition;
        const { selectedTrackId, selectedStaveIndex, setSelectedStave } = useEditorStore.getState();
        if (composition && selectedTrackId) {
          const track = composition.tracks.find(t => t.id === selectedTrackId);
          const staveCount = track?.staves?.length ?? 1;
          if (staveCount > 1) {
            e.preventDefault();
            const nextStave = (selectedStaveIndex + 1) % staveCount;
            setSelectedStave(nextStave);
          }
        }
        return;
      }

      // --- Duration selection: 1-5 ---
      if (!e.shiftKey && !e.altKey && KEY_TO_DURATION[key]) {
        e.preventDefault();
        useEditorStore.getState().setSelectedDuration({ ...KEY_TO_DURATION[key] });
        return;
      }

      // --- Dotted toggle: period ---
      if (key === '.' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        useEditorStore.getState().toggleDotted();
        return;
      }

      // --- Accidental modifiers ---
      if ((key === '=' || key === '+') && !e.altKey) {
        e.preventDefault();
        pendingAccidentalRef.current = 1; // sharp
        return;
      }
      if (key === '-' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        pendingAccidentalRef.current = -1; // flat
        return;
      }
      if (key === '0' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        pendingAccidentalRef.current = 0; // natural (reset)
        return;
      }

      // --- Rest: R key ---
      if (key === 'r' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        const duration = getEffectiveDuration();
        onRestEntry(duration);
        return;
      }

      // --- Octave shift: Shift+Arrow ---
      if (e.shiftKey && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        onOctaveShift(e.key === 'ArrowUp' ? 1 : -1);
        return;
      }

      // --- Note entry: A-G ---
      const step = KEY_TO_STEP[key];
      if (step) {
        e.preventDefault();
        const alter = (pendingAccidentalRef.current || 0) as NonNullable<Pitch['alter']>;
        const octave = inferOctave(step, alter, lastPitchRef.current, defaultOctave);

        const pitch: Pitch = { step, octave, alter };
        const duration = getEffectiveDuration();

        if (e.shiftKey && !e.altKey) {
          // Shift+letter: major chord preset
          onNoteEntry(pitch, duration, { chordType: 'major' });
          onPlayNote(pitch, duration);
        } else if (e.altKey && !e.shiftKey) {
          // Alt+letter: add pitch on top of last note (custom chord voicing)
          // This is handled by appending as a single note but with chord-building
          // semantics — the caller should merge it into the previous element
          onNoteEntry(pitch, duration, { chordType: 'none' });
          onPlayNote(pitch, duration);
        } else {
          // Plain letter: single note
          onNoteEntry(pitch, duration);
          onPlayNote(pitch, duration);
        }

        lastPitchRef.current = pitch;
        // Clear accidental after use (it's a one-shot modifier)
        pendingAccidentalRef.current = 0;
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown, {
      signal: abortRef.current.signal,
    });

    return () => {
      abortRef.current?.abort();
    };
  }, [onNoteEntry, onRestEntry, onPlayNote, onOctaveShift, getEffectiveDuration]);
}
