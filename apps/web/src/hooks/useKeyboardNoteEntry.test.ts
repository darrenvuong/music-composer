/**
 * Tests for useKeyboardNoteEntry: keyboard-driven step-time note entry.
 *
 * The hook attaches a global keydown listener and converts keys (A-G, 1-5,
 * R, accidentals, Tab) into note/rest/duration/octave actions. We focus on
 * the high-leverage paths: note/rest entry, accidental modifiers, duration
 * shortcuts, and the "ignore Ctrl/Cmd" guard.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEditorStore } from 'music-engine';
import { useKeyboardNoteEntry } from './useKeyboardNoteEntry';
import type { Pitch, Duration } from 'types';

type Calls = {
  onNoteEntry: ReturnType<typeof vi.fn>;
  onRestEntry: ReturnType<typeof vi.fn>;
  onPlayNote: ReturnType<typeof vi.fn>;
  onOctaveShift: ReturnType<typeof vi.fn>;
};

function setupHook(): Calls {
  const calls: Calls = {
    onNoteEntry: vi.fn(),
    onRestEntry: vi.fn(),
    onPlayNote: vi.fn(),
    onOctaveShift: vi.fn(),
  };
  // Vitest 4 types vi.fn() as a generic Mock that isn't structurally assignable
  // to the hook's typed action signatures; cast to the hook's expected param type.
  renderHook(() => useKeyboardNoteEntry(calls as Parameters<typeof useKeyboardNoteEntry>[0]));
  return calls;
}

function press(key: string, modifiers: { shift?: boolean; alt?: boolean; ctrl?: boolean; meta?: boolean } = {}) {
  window.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      shiftKey: modifiers.shift,
      altKey: modifiers.alt,
      ctrlKey: modifiers.ctrl,
      metaKey: modifiers.meta,
    })
  );
}

describe('useKeyboardNoteEntry', () => {
  beforeEach(() => {
    // Reset editor store so each test starts from defaults (quarter note, no dot)
    useEditorStore.getState().reset();
  });

  describe('note entry', () => {
    it('A-G keys trigger onNoteEntry + onPlayNote with the chosen step', () => {
      const calls = setupHook();
      press('c');

      expect(calls.onNoteEntry).toHaveBeenCalledTimes(1);
      const [pitch, duration] = calls.onNoteEntry.mock.calls[0] as [Pitch, Duration];
      expect(pitch.step).toBe('C');
      expect(duration).toEqual({ numerator: 1, denominator: 4 });
      expect(calls.onPlayNote).toHaveBeenCalledTimes(1);
    });

    it('Shift+letter triggers chord-mode entry', () => {
      const calls = setupHook();
      press('c', { shift: true });

      expect(calls.onNoteEntry).toHaveBeenCalledTimes(1);
      const [, , options] = calls.onNoteEntry.mock.calls[0];
      expect(options).toEqual({ chordType: 'major' });
    });

    it('Alt+letter triggers chord-voicing add (chordType: none)', () => {
      const calls = setupHook();
      press('c', { alt: true });

      expect(calls.onNoteEntry).toHaveBeenCalledTimes(1);
      const [, , options] = calls.onNoteEntry.mock.calls[0];
      expect(options).toEqual({ chordType: 'none' });
    });

    it('R triggers onRestEntry, not onNoteEntry', () => {
      const calls = setupHook();
      press('r');

      expect(calls.onRestEntry).toHaveBeenCalledTimes(1);
      expect(calls.onNoteEntry).not.toHaveBeenCalled();
    });
  });

  describe('accidentals (one-shot modifiers)', () => {
    it('+ then C produces C# (alter=1)', () => {
      const calls = setupHook();
      press('+');
      press('c');

      const [pitch] = calls.onNoteEntry.mock.calls[0] as [Pitch];
      expect(pitch.alter).toBe(1);
    });

    it('- then C produces Cb (alter=-1)', () => {
      const calls = setupHook();
      press('-');
      press('c');

      const [pitch] = calls.onNoteEntry.mock.calls[0] as [Pitch];
      expect(pitch.alter).toBe(-1);
    });

    it('accidental clears after one note (next note is natural)', () => {
      const calls = setupHook();
      press('+');
      press('c'); // C#
      press('d'); // should be D natural, not D#

      const [pitchD] = calls.onNoteEntry.mock.calls[1] as [Pitch];
      expect(pitchD.alter).toBe(0);
    });
  });

  describe('duration shortcuts', () => {
    it('1-5 keys update selectedDuration in the editor store', () => {
      setupHook();

      press('2');
      expect(useEditorStore.getState().selectedDuration).toEqual({
        numerator: 1,
        denominator: 2,
      }); // half

      press('5');
      expect(useEditorStore.getState().selectedDuration).toEqual({
        numerator: 1,
        denominator: 16,
      }); // sixteenth
    });

    it('. toggles dotted state', () => {
      setupHook();
      expect(useEditorStore.getState().isDotted).toBe(false);

      press('.');
      expect(useEditorStore.getState().isDotted).toBe(true);

      press('.');
      expect(useEditorStore.getState().isDotted).toBe(false);
    });
  });

  describe('octave shift', () => {
    it('Shift+ArrowUp calls onOctaveShift(+1)', () => {
      const calls = setupHook();
      press('ArrowUp', { shift: true });
      expect(calls.onOctaveShift).toHaveBeenCalledWith(1);
    });

    it('Shift+ArrowDown calls onOctaveShift(-1)', () => {
      const calls = setupHook();
      press('ArrowDown', { shift: true });
      expect(calls.onOctaveShift).toHaveBeenCalledWith(-1);
    });
  });

  describe('modifier guards', () => {
    it('Ctrl+key is ignored (belongs to useKeyboardShortcuts)', () => {
      const calls = setupHook();
      press('c', { ctrl: true });
      expect(calls.onNoteEntry).not.toHaveBeenCalled();
    });

    it('Cmd+key is ignored', () => {
      const calls = setupHook();
      press('c', { meta: true });
      expect(calls.onNoteEntry).not.toHaveBeenCalled();
    });
  });

  describe('octave inference', () => {
    it('repeated entries stay near the previous note', () => {
      const calls = setupHook();
      press('c'); // C4 (default octave)
      press('g'); // G should land in octave 3 (G3 is closer to C4 than G4)

      const [c] = calls.onNoteEntry.mock.calls[0] as [Pitch];
      const [g] = calls.onNoteEntry.mock.calls[1] as [Pitch];

      expect(c.octave).toBe(4);
      // G3 (MIDI 55) → distance 5; G4 (MIDI 67) → distance 7. So G3 wins.
      expect(g.octave).toBe(3);
    });
  });
});
