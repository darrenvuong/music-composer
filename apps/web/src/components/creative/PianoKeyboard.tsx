import { useState, useCallback, useEffect, useRef } from 'react';
import { playNote as audioPlayNote, initAudio, isAudioInitialized } from 'audio-bridge';
import { midiToPitch } from 'music-engine';
import type { Pitch, Duration } from 'types';
import './PianoKeyboard.css';

interface PianoKeyboardProps {
  /** Callback when a key is pressed - receives the pitch */
  onNoteInput: (pitch: Pitch) => void;
  /** Optional callback for audio preview - if not provided, uses default audio-bridge */
  onAudioPreview?: (pitch: Pitch, duration: Duration) => void;
  /** Lowest octave of full keyboard range (default: 1) */
  minOctave?: number;
  /** Highest octave of full keyboard range (default: 7) */
  maxOctave?: number;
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

// Whether each note in the chromatic scale is a sharp/black key
const IS_SHARP: readonly boolean[] = [
  false, true, false, true, false, false, true, false, true, false, true, false
];

// Display names for keys
const KEY_DISPLAY_NAMES: readonly string[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

// Key dimensions (must match CSS values)
const WHITE_KEY_WIDTH = 36;
const BLACK_KEY_WIDTH = 22;
const KEYS_PER_OCTAVE = 7; // white keys per octave

// midiToPitch imported from music-engine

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
 * Calculate the left position for a black key within an octave
 */
function getBlackKeyPosition(noteIndex: number): number {
  // Black keys are positioned between white keys
  const positions: Record<number, number> = {
    1: 0.65,   // C#
    3: 1.75,   // D#
    6: 3.65,   // F#
    8: 4.7,    // G#
    10: 5.8,   // A#
  };
  return positions[noteIndex] ?? 0;
}

/**
 * Virtual piano keyboard component for note input
 * Shows full keyboard with smooth horizontal scrolling
 */
export function PianoKeyboard({
  onNoteInput,
  onAudioPreview,
  minOctave = 1,
  maxOctave = 7,
  showLabels = true,
  disabled = false,
}: PianoKeyboardProps) {
  const [pressedKey, setPressedKey] = useState<number | null>(null);
  const [scrollOffset, setScrollOffset] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [initialized, setInitialized] = useState(false);

  const totalOctaves = maxOctave - minOctave;
  const keys = generateKeys(minOctave, totalOctaves);
  const whiteKeys = keys.filter(k => !k.isBlack);
  const blackKeys = keys.filter(k => k.isBlack);

  // Total width of all keys
  const totalWidth = whiteKeys.length * WHITE_KEY_WIDTH;

  // Check if scrolling is needed
  const needsScroll = totalWidth > viewportWidth && viewportWidth > 0;

  // Calculate max scroll offset (how far we can scroll right)
  const maxScroll = Math.max(0, totalWidth - viewportWidth);

  // Measure viewport width
  useEffect(() => {
    const updateWidth = () => {
      if (viewportRef.current) {
        setViewportWidth(viewportRef.current.clientWidth);
      }
    };

    // Use ResizeObserver for accurate measurements
    const resizeObserver = new ResizeObserver(updateWidth);
    if (viewportRef.current) {
      resizeObserver.observe(viewportRef.current);
    }

    updateWidth();
    return () => resizeObserver.disconnect();
  }, []);

  // Center the keyboard initially (around C4)
  useEffect(() => {
    if (viewportWidth > 0 && !initialized && totalWidth > viewportWidth) {
      // Calculate position to center C4 (MIDI 60)
      const c4Index = whiteKeys.findIndex(k => k.midi === 60);
      if (c4Index >= 0) {
        const c4Position = c4Index * WHITE_KEY_WIDTH;
        const centerOffset = c4Position - (viewportWidth / 2) + (WHITE_KEY_WIDTH / 2);
        setScrollOffset(Math.max(0, Math.min(maxScroll, centerOffset)));
        setInitialized(true);
      }
    }
  }, [viewportWidth, totalWidth, maxScroll, whiteKeys, initialized]);

  // Navigate keyboard left
  const scrollLeft = useCallback(() => {
    const octaveWidth = KEYS_PER_OCTAVE * WHITE_KEY_WIDTH;
    setScrollOffset(prev => Math.max(0, prev - octaveWidth));
  }, []);

  // Navigate keyboard right
  const scrollRight = useCallback(() => {
    const octaveWidth = KEYS_PER_OCTAVE * WHITE_KEY_WIDTH;
    setScrollOffset(prev => Math.min(maxScroll, prev + octaveWidth));
  }, [maxScroll]);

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

    const pitch = midiToPitch(midi);
    const previewDuration: Duration = { numerator: 1, denominator: 8 };

    // Play audio preview - use custom callback or default to audio-bridge
    if (onAudioPreview) {
      onAudioPreview(pitch, previewDuration);
    } else {
      await ensureAudio();
      audioPlayNote(pitch, previewDuration, { tempo: 120 });
    }

    // Notify parent of the note input
    onNoteInput(pitch);
  }, [disabled, ensureAudio, onNoteInput, onAudioPreview]);

  // Handle key release
  const handleKeyRelease = useCallback(() => {
    setPressedKey(null);
  }, []);

  // Keyboard shortcuts for navigation and note input
  useEffect(() => {
    if (disabled) return;

    const controller = new AbortController();

    // Map computer keys to piano keys relative to current view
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
      if (e.repeat) return;

      // Don't intercept when typing in input/textarea
      const active = document.activeElement;
      const isEditable = active?.tagName === 'INPUT' ||
                         active?.tagName === 'TEXTAREA' ||
                         (active as HTMLElement)?.isContentEditable;
      if (isEditable) return;

      // Arrow key navigation
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollLeft();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollRight();
        return;
      }

      // Calculate which octave is currently centered/visible
      const visibleOctave = Math.floor(scrollOffset / (KEYS_PER_OCTAVE * WHITE_KEY_WIDTH)) + minOctave + 1;

      const noteOffset = keyMap[e.key.toLowerCase()];
      if (noteOffset !== undefined) {
        const midi = (visibleOctave + 1) * 12 + noteOffset;
        handleKeyPress(midi);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const noteOffset = keyMap[e.key.toLowerCase()];
      if (noteOffset !== undefined) {
        handleKeyRelease();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { signal: controller.signal });
    window.addEventListener('keyup', handleKeyUp, { signal: controller.signal });

    return () => controller.abort();
  }, [disabled, scrollOffset, minOctave, handleKeyPress, handleKeyRelease, scrollLeft, scrollRight]);

  const canScrollLeft = scrollOffset > 0;
  const canScrollRight = scrollOffset < maxScroll - 1; // -1 for float precision

  return (
    <div className={`piano-keyboard ${disabled ? 'disabled' : ''}`}>
      {/* Scroll container */}
      <div className="piano-scroll-container">
        {/* Left scroll indicator */}
        {needsScroll && (
          <button
            className={`scroll-indicator left ${canScrollLeft ? 'active' : ''}`}
            onClick={scrollLeft}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
          >
            ◀
          </button>
        )}

        {/* Viewport - ref here for accurate width measurement */}
        <div className="piano-viewport" ref={viewportRef}>
          <div
            className="piano-keys"
            style={{
              transform: `translateX(${-scrollOffset}px)`,
              width: `${totalWidth}px`,
            }}
          >
            {/* White keys */}
            {whiteKeys.map((key, index) => {
              const octave = Math.floor(key.midi / 12) - 1;
              return (
                <button
                  key={key.midi}
                  className={`piano-key white ${pressedKey === key.midi ? 'pressed' : ''}`}
                  style={{ left: `${index * WHITE_KEY_WIDTH}px` }}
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
                  aria-label={`${key.name}${octave}`}
                >
                  {showLabels && key.name === 'C' && (
                    <span className="key-label">C{octave}</span>
                  )}
                </button>
              );
            })}

            {/* Black keys */}
            {blackKeys.map((key) => {
              const noteIndex = key.midi % 12;
              const octave = Math.floor(key.midi / 12) - 1;
              const octaveNum = octave - minOctave;
              const position = getBlackKeyPosition(noteIndex) + octaveNum * KEYS_PER_OCTAVE;

              return (
                <button
                  key={key.midi}
                  className={`piano-key black ${pressedKey === key.midi ? 'pressed' : ''}`}
                  style={{ left: `${position * WHITE_KEY_WIDTH + (WHITE_KEY_WIDTH - BLACK_KEY_WIDTH / 2)}px` }}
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
                  aria-label={`${key.name}${octave}`}
                />
              );
            })}

            {/* White key click targets — exposed bottom portion above black keys in z-order */}
            {whiteKeys.map((key, index) => {
              const octave = Math.floor(key.midi / 12) - 1;
              return (
                <div
                  key={`target-${key.midi}`}
                  className="piano-key-target"
                  style={{ left: `${index * WHITE_KEY_WIDTH}px` }}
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
                  role="button"
                  aria-label={`${key.name}${octave}`}
                />
              );
            })}
          </div>
        </div>

        {/* Right scroll indicator */}
        {needsScroll && (
          <button
            className={`scroll-indicator right ${canScrollRight ? 'active' : ''}`}
            onClick={scrollRight}
            disabled={!canScrollRight}
            aria-label="Scroll right"
          >
            ▶
          </button>
        )}
      </div>

      {/* Keyboard hint */}
      {needsScroll && (
        <div className="keyboard-hint">
          ← → to scroll • Letter keys play notes
        </div>
      )}
    </div>
  );
}
