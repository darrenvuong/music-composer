import { useState, useCallback, useEffect, useRef } from 'react';
import { playNote as audioPlayNote, initAudio, isAudioInitialized } from 'audio-bridge';
import type { Pitch } from 'types';
import './PianoKeyboard.css';

interface PianoKeyboardProps {
  /** Callback when a key is pressed - receives the pitch */
  onNoteInput: (pitch: Pitch) => void;
  /** Lowest octave of full keyboard range (default: 2) */
  minOctave?: number;
  /** Highest octave of full keyboard range (default: 6) */
  maxOctave?: number;
  /** Number of octaves visible at once (default: 2) */
  visibleOctaves?: number;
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
 * Supports scrolling through a full keyboard range using arrow keys
 */
export function PianoKeyboard({
  onNoteInput,
  minOctave = 2,
  maxOctave = 6,
  visibleOctaves = 2,
  showLabels = true,
  disabled = false,
}: PianoKeyboardProps) {
  const [pressedKey, setPressedKey] = useState<number | null>(null);
  // Viewport tracks which octave we're currently viewing from
  const [viewportOctave, setViewportOctave] = useState(3); // Default to C3-C5 view
  const containerRef = useRef<HTMLDivElement>(null);

  // Calculate bounds for viewport navigation
  const totalOctaves = maxOctave - minOctave;
  const maxViewportOctave = maxOctave - visibleOctaves;

  // Generate keys for the current viewport
  const keys = generateKeys(viewportOctave, visibleOctaves);

  // Separate white and black keys for proper layering
  const whiteKeys = keys.filter(k => !k.isBlack);
  const blackKeys = keys.filter(k => k.isBlack);

  // Navigate viewport left (lower octaves)
  const navigateLeft = useCallback(() => {
    setViewportOctave(prev => Math.max(minOctave, prev - 1));
  }, [minOctave]);

  // Navigate viewport right (higher octaves)
  const navigateRight = useCallback(() => {
    setViewportOctave(prev => Math.min(maxViewportOctave, prev + 1));
  }, [maxViewportOctave]);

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

  // Keyboard shortcuts for computer keyboard input and arrow navigation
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

      // Arrow key navigation for viewport
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateLeft();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateRight();
        return;
      }

      const noteOffset = keyMap[e.key.toLowerCase()];
      if (noteOffset !== undefined) {
        const midi = (viewportOctave + 1) * 12 + noteOffset;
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
  }, [disabled, viewportOctave, handleKeyPress, handleKeyRelease, navigateLeft, navigateRight]);

  const canNavigateLeft = viewportOctave > minOctave;
  const canNavigateRight = viewportOctave < maxViewportOctave;

  return (
    <div className={`piano-keyboard ${disabled ? 'disabled' : ''}`} ref={containerRef}>
      {/* Navigation and position indicator */}
      <div className="piano-nav">
        <button
          className="nav-arrow nav-left"
          onClick={navigateLeft}
          disabled={!canNavigateLeft || disabled}
          aria-label="Show lower octaves"
        >
          ◀
        </button>
        <span className="octave-indicator">
          C{viewportOctave}–C{viewportOctave + visibleOctaves}
        </span>
        <button
          className="nav-arrow nav-right"
          onClick={navigateRight}
          disabled={!canNavigateRight || disabled}
          aria-label="Show higher octaves"
        >
          ▶
        </button>
      </div>

      {/* Octave range minimap */}
      <div className="octave-minimap">
        {Array.from({ length: totalOctaves }, (_, i) => {
          const octave = minOctave + i;
          const isVisible = octave >= viewportOctave && octave < viewportOctave + visibleOctaves;
          return (
            <div
              key={octave}
              className={`minimap-octave ${isVisible ? 'visible' : ''}`}
              onClick={() => setViewportOctave(Math.min(octave, maxViewportOctave))}
              title={`Octave ${octave}`}
            />
          );
        })}
      </div>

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
          const octaveOffset = Math.floor((key.midi - (viewportOctave + 1) * 12) / 12);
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

      {/* Keyboard shortcut hint */}
      <div className="keyboard-hint">
        Use ← → arrow keys to scroll octaves
      </div>
    </div>
  );
}
