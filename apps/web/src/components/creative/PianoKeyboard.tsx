import { useState, useCallback, useEffect } from 'react';
import { playNote as audioPlayNote, initAudio, isAudioInitialized } from 'audio-bridge';
import type { Pitch } from 'types';
import './PianoKeyboard.css';

interface PianoKeyboardProps {
  /** Callback when a key is pressed - receives the pitch */
  onNoteInput: (pitch: Pitch) => void;
  /** Lowest octave shown (default: 3) */
  startOctave?: number;
  /** Number of octaves to display (default: 2) */
  octaveCount?: number;
  /** Show key names on white keys (default: true) */
  showLabels?: boolean;
  /** Disable keyboard interaction */
  disabled?: boolean;
}

interface PianoKey {
  midi: number;
  name: string;
  isBlack: boolean;
}

// Note names indexed by MIDI note % 12
const NOTE_NAMES: readonly ('C' | 'C' | 'D' | 'D' | 'E' | 'F' | 'F' | 'G' | 'G' | 'A' | 'A' | 'B')[] = [
  'C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'
];

// Whether each note in the chromatic scale is a sharp/black key
const IS_SHARP: readonly boolean[] = [
  false, true, false, true, false, false, true, false, true, false, true, false
];

// Display names for keys
const KEY_DISPLAY_NAMES: readonly string[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

/**
 * Convert MIDI note number to Pitch type
 */
function midiToPitch(midi: number): Pitch {
  const noteIndex = midi % 12;
  const step = NOTE_NAMES[noteIndex];
  const octave = Math.floor(midi / 12) - 1;
  const alter = IS_SHARP[noteIndex] ? 1 : undefined;

  return {
    step,
    octave,
    alter: alter as Pitch['alter'],
  };
}

/**
 * Generate keys for the piano keyboard
 */
function generateKeys(startOctave: number, octaveCount: number): PianoKey[] {
  const keys: PianoKey[] = [];
  const startMidi = (startOctave + 1) * 12; // MIDI note 0 = C-1, so C4 = 60

  for (let octave = 0; octave < octaveCount; octave++) {
    for (let note = 0; note < 12; note++) {
      const midi = startMidi + octave * 12 + note;
      keys.push({
        midi,
        name: KEY_DISPLAY_NAMES[note],
        isBlack: IS_SHARP[note],
      });
    }
  }

  return keys;
}

/**
 * Calculate the left position for a black key
 */
function getBlackKeyPosition(noteIndex: number): number {
  // Black keys are positioned between white keys
  // C# between C and D, D# between D and E, etc.
  const positions: Record<number, number> = {
    1: 0.6,   // C#
    3: 1.75,  // D#
    6: 3.6,   // F#
    8: 4.7,   // G#
    10: 5.8,  // A#
  };
  return positions[noteIndex] ?? 0;
}

/**
 * Virtual piano keyboard component for note input
 */
export function PianoKeyboard({
  onNoteInput,
  startOctave = 3,
  octaveCount = 2,
  showLabels = true,
  disabled = false,
}: PianoKeyboardProps) {
  const [pressedKey, setPressedKey] = useState<number | null>(null);
  const keys = generateKeys(startOctave, octaveCount);

  // Separate white and black keys for proper layering
  const whiteKeys = keys.filter(k => !k.isBlack);
  const blackKeys = keys.filter(k => k.isBlack);

  // Ensure audio is ready
  const ensureAudio = useCallback(async () => {
    if (!isAudioInitialized()) {
      try {
        await initAudio();
      } catch (error) {
        console.warn('Failed to initialize audio:', error);
      }
    }
  }, []);

  // Handle key press (mouse or touch)
  const handleKeyPress = useCallback(async (midi: number) => {
    if (disabled) return;

    setPressedKey(midi);
    await ensureAudio();

    const pitch = midiToPitch(midi);

    // Play the note with a short preview duration
    audioPlayNote(pitch, { numerator: 1, denominator: 8 }, { tempo: 120 });

    // Notify parent of the note input
    onNoteInput(pitch);
  }, [disabled, ensureAudio, onNoteInput]);

  // Handle key release
  const handleKeyRelease = useCallback(() => {
    setPressedKey(null);
  }, []);

  // Keyboard shortcuts for computer keyboard input
  useEffect(() => {
    if (disabled) return;

    // Map computer keys to piano keys
    // a, s, d, f, g, h, j = C, D, E, F, G, A, B (white keys)
    // w, e, t, y, u = C#, D#, F#, G#, A# (black keys)
    const keyMap: Record<string, number> = {
      'a': 0,  // C
      'w': 1,  // C#
      's': 2,  // D
      'e': 3,  // D#
      'd': 4,  // E
      'f': 5,  // F
      't': 6,  // F#
      'g': 7,  // G
      'y': 8,  // G#
      'h': 9,  // A
      'u': 10, // A#
      'j': 11, // B
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return; // Ignore key repeat

      const noteOffset = keyMap[e.key.toLowerCase()];
      if (noteOffset !== undefined) {
        const midi = (startOctave + 1) * 12 + noteOffset;
        handleKeyPress(midi);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const noteOffset = keyMap[e.key.toLowerCase()];
      if (noteOffset !== undefined) {
        handleKeyRelease();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [disabled, startOctave, handleKeyPress, handleKeyRelease]);

  return (
    <div className={`piano-keyboard ${disabled ? 'disabled' : ''}`}>
      <div className="piano-keys">
        {/* White keys */}
        {whiteKeys.map((key) => (
          <button
            key={key.midi}
            className={`piano-key white ${pressedKey === key.midi ? 'pressed' : ''}`}
            onMouseDown={() => handleKeyPress(key.midi)}
            onMouseUp={handleKeyRelease}
            onMouseLeave={handleKeyRelease}
            onTouchStart={(e) => {
              e.preventDefault();
              handleKeyPress(key.midi);
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              handleKeyRelease();
            }}
            disabled={disabled}
            aria-label={`${key.name} key`}
          >
            {showLabels && <span className="key-label">{key.name}</span>}
          </button>
        ))}

        {/* Black keys (positioned absolutely over white keys) */}
        {blackKeys.map((key) => {
          const noteIndex = key.midi % 12;
          const octaveOffset = Math.floor((key.midi - (startOctave + 1) * 12) / 12);
          const position = getBlackKeyPosition(noteIndex) + octaveOffset * 7;

          return (
            <button
              key={key.midi}
              className={`piano-key black ${pressedKey === key.midi ? 'pressed' : ''}`}
              style={{ left: `${position * 40 + 26}px` }}
              onMouseDown={() => handleKeyPress(key.midi)}
              onMouseUp={handleKeyRelease}
              onMouseLeave={handleKeyRelease}
              onTouchStart={(e) => {
                e.preventDefault();
                handleKeyPress(key.midi);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                handleKeyRelease();
              }}
              disabled={disabled}
              aria-label={`${key.name} key`}
            />
          );
        })}
      </div>
    </div>
  );
}
