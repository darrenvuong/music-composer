/**
 * Piano Roll MIDI editor component.
 * Displays notes on a grid with piano keyboard on left and time extending right.
 * Supports click to place notes, drag to resize duration, and velocity editing.
 */
import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import type { Measure } from 'types';
import {
  compositionNotesToPianoRoll,
  pianoRollToCompositionNotes,
  midiToNoteName,
  midiToPitch,
  DEFAULT_TEMPO,
  type PianoRollNote,
} from 'music-engine';
import { playNote as audioPlayNote, initAudio, isAudioInitialized } from 'audio-bridge';
import { PianoRollNoteComponent } from './PianoRollNote';
import { VelocityLane } from './VelocityLane';
import './PianoRoll.css';

interface PianoRollProps {
  /** Measures from the composition to display/edit */
  measures: Measure[];
  /** Callback when measures are modified */
  onMeasuresChange: (measures: Measure[]) => void;
  /** Total beats in the composition */
  totalBeats: number;
  /** Beats per measure (e.g., 4 for 4/4 time) */
  beatsPerMeasure: number;
  /** Currently selected note ID */
  selectedNoteId?: string;
  /** Callback when note selection changes */
  onNoteSelect?: (noteId: string | null) => void;
  /** Whether playback is currently active */
  isPlaying?: boolean;
  /** Whether playback is paused */
  isPaused?: boolean;
  /** Get current playback position in seconds */
  getPlaybackPosition?: () => number;
  /** Tempo in BPM */
  tempo?: number;
  /** Set of note IDs currently being played (for highlighting) */
  playingNoteIds?: Set<string>;
}

// Piano key range (C2 to C7 = MIDI 36 to 96)
const MIN_MIDI = 36;
const MAX_MIDI = 96;
const TOTAL_KEYS = MAX_MIDI - MIN_MIDI + 1;

// Sizing constants
const KEY_HEIGHT = 16;
const BEAT_WIDTH = 40;
const KEYBOARD_WIDTH = 60;

/**
 * Check if a MIDI note is a black key.
 */
function isBlackKey(midiNote: number): boolean {
  const noteInOctave = midiNote % 12;
  // Black keys: 1 (C#), 3 (D#), 6 (F#), 8 (G#), 10 (A#)
  return [1, 3, 6, 8, 10].includes(noteInOctave);
}

export function PianoRoll({
  measures,
  onMeasuresChange,
  totalBeats,
  beatsPerMeasure,
  selectedNoteId,
  onNoteSelect,
  isPlaying,
  isPaused,
  getPlaybackPosition,
  tempo,
  playingNoteIds,
}: PianoRollProps) {
  // Convert composition notes to piano roll format
  const notes = useMemo(
    () => compositionNotesToPianoRoll(measures, beatsPerMeasure),
    [measures, beatsPerMeasure]
  );

  const [isDragging, setIsDragging] = useState(false);
  const keyboardScrollRef = useRef<HTMLDivElement>(null);
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);

  // Animate playhead via direct DOM manipulation — no React state updates
  useEffect(() => {
    if (!isPlaying || !getPlaybackPosition) return;

    const beatsPerSecond = (tempo ?? DEFAULT_TEMPO) / 60;
    let rafId: number;

    const updatePlayhead = () => {
      if (playheadRef.current) {
        const positionInSeconds = getPlaybackPosition();
        const beat = positionInSeconds * beatsPerSecond;
        playheadRef.current.style.left = `${beat * BEAT_WIDTH}px`;
        playheadRef.current.style.display = beat >= 0 ? '' : 'none';
      }
      rafId = requestAnimationFrame(updatePlayhead);
    };

    rafId = requestAnimationFrame(updatePlayhead);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, getPlaybackPosition, tempo]);

  // Calculate total measures needed
  const totalMeasures = useMemo(
    () => Math.ceil(totalBeats / beatsPerMeasure),
    [totalBeats, beatsPerMeasure]
  );

  // Sync changes back to composition
  const updateNotes = useCallback(
    (newNotes: PianoRollNote[]) => {
      const newMeasures = pianoRollToCompositionNotes(
        newNotes,
        beatsPerMeasure,
        totalMeasures
      );
      onMeasuresChange(newMeasures);
    },
    [onMeasuresChange, beatsPerMeasure, totalMeasures]
  );

  // Generate piano keys (descending - high notes at top)
  const keys = useMemo(() => {
    const result: { midi: number; name: string; isBlack: boolean }[] = [];
    for (let midi = MAX_MIDI; midi >= MIN_MIDI; midi--) {
      const name = midiToNoteName(midi);
      result.push({ midi, name, isBlack: isBlackKey(midi) });
    }
    return result;
  }, []);

  // Handle grid click to create new note
  const handleGridClick = useCallback(
    (e: React.MouseEvent) => {
      if (!gridRef.current || isDragging) return;

      // Get the grid's bounding rect (the click target)
      const rect = gridRef.current.getBoundingClientRect();
      // Position within the grid, accounting for scroll
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Calculate beat and MIDI note from click position
      const startBeat = Math.floor(x / BEAT_WIDTH);
      const keyIndex = Math.floor(y / KEY_HEIGHT);
      const midi = MAX_MIDI - keyIndex;

      // Validate position
      if (
        midi < MIN_MIDI ||
        midi > MAX_MIDI ||
        startBeat < 0 ||
        startBeat >= totalBeats
      ) {
        return;
      }

      // Create new note at clicked position (default: quarter note)
      const newNote: PianoRollNote = {
        id: crypto.randomUUID(),
        midiNote: midi,
        startBeat,
        durationBeats: 1, // Quarter note default
        velocity: 80,
      };

      updateNotes([...notes, newNote]);
      onNoteSelect?.(newNote.id);
    },
    [notes, updateNotes, onNoteSelect, totalBeats, isDragging]
  );

  // Handle note click (selection)
  const handleNoteClick = useCallback(
    (noteId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      onNoteSelect?.(noteId);
    },
    [onNoteSelect]
  );

  // Handle note deletion
  const handleNoteDelete = useCallback(
    (noteId: string) => {
      updateNotes(notes.filter((n) => n.id !== noteId));
      if (selectedNoteId === noteId) {
        onNoteSelect?.(null);
      }
    },
    [notes, updateNotes, selectedNoteId, onNoteSelect]
  );

  // Handle note duration change (resize)
  const handleNoteDurationChange = useCallback(
    (noteId: string, durationBeats: number) => {
      updateNotes(
        notes.map((n) => (n.id === noteId ? { ...n, durationBeats } : n))
      );
    },
    [notes, updateNotes]
  );

  // Handle velocity change
  const handleVelocityChange = useCallback(
    (noteId: string, velocity: number) => {
      updateNotes(notes.map((n) => (n.id === noteId ? { ...n, velocity } : n)));
    },
    [notes, updateNotes]
  );

  // Handle drag state for preventing click during resize
  const handleDragStart = useCallback(() => setIsDragging(true), []);
  const handleDragEnd = useCallback(() => {
    // Delay reset to prevent click firing after drag
    setTimeout(() => setIsDragging(false), 0);
  }, []);

  // Handle piano key click to preview note
  const handleKeyClick = useCallback(async (midi: number) => {
    // Ensure audio is initialized
    if (!isAudioInitialized()) {
      try {
        await initAudio();
      } catch (error) {
        console.warn('Failed to initialize audio:', error);
        return;
      }
    }
    // Play a short preview note
    const pitch = midiToPitch(midi);
    audioPlayNote(pitch, { numerator: 1, denominator: 8 }, { tempo: 120 });
  }, []);

  const gridWidth = totalBeats * BEAT_WIDTH;
  const gridHeight = TOTAL_KEYS * KEY_HEIGHT;

  return (
    <div className="piano-roll">
      <div className="piano-roll-main">
        {/* Piano keyboard - fixed on left, syncs scroll with grid */}
        <div
          className="piano-keyboard-container"
          style={{ width: KEYBOARD_WIDTH }}
          ref={keyboardScrollRef}
          onScroll={(e) => {
            // Sync grid vertical scroll with keyboard
            if (gridScrollRef.current) {
              gridScrollRef.current.scrollTop = e.currentTarget.scrollTop;
            }
          }}
        >
          <div className="piano-keyboard" style={{ height: gridHeight }}>
            {keys.map(({ midi, name, isBlack }) => (
              <div
                key={midi}
                className={`piano-roll-key ${isBlack ? 'piano-roll-key--black' : 'piano-roll-key--white'}`}
                style={{ height: KEY_HEIGHT, cursor: 'pointer' }}
                onClick={() => handleKeyClick(midi)}
              >
                {/* Show label on C notes */}
                {name.startsWith('C') && !isBlack && (
                  <span className="piano-roll-key-label">{name}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Note grid - scrollable area */}
        <div
          className="piano-roll-scroll"
          ref={gridScrollRef}
          onScroll={(e) => {
            // Sync keyboard vertical scroll with grid
            if (keyboardScrollRef.current) {
              keyboardScrollRef.current.scrollTop = e.currentTarget.scrollTop;
            }
          }}
        >
          <div
            ref={gridRef}
            className="piano-roll-grid"
            style={{ width: gridWidth, height: gridHeight }}
            onClick={handleGridClick}
          >
          {/* Horizontal lines for each key */}
          {keys.map(({ midi, isBlack }) => (
            <div
              key={`row-${midi}`}
              className={`grid-row ${isBlack ? 'black-key' : 'white-key'}`}
              style={{
                top: (MAX_MIDI - midi) * KEY_HEIGHT,
                height: KEY_HEIGHT,
                width: gridWidth,
              }}
            />
          ))}

          {/* Vertical beat/measure lines */}
          {Array.from({ length: totalBeats + 1 }).map((_, beat) => (
            <div
              key={`line-${beat}`}
              className={`grid-line ${beat % beatsPerMeasure === 0 ? 'measure' : ''}`}
              style={{ left: beat * BEAT_WIDTH }}
            />
          ))}

          {/* Playhead - position updated via ref, no re-renders */}
          <div
            ref={playheadRef}
            className="piano-roll-playhead"
            style={{ display: 'none' }}
          />

          {/* Notes */}
          {notes.map((note) => {
            const y = (MAX_MIDI - note.midiNote) * KEY_HEIGHT;
            const x = note.startBeat * BEAT_WIDTH;
            const width = note.durationBeats * BEAT_WIDTH;

            return (
              <PianoRollNoteComponent
                key={note.id}
                note={note}
                x={x}
                y={y}
                width={width}
                height={KEY_HEIGHT}
                beatWidth={BEAT_WIDTH}
                isSelected={note.id === selectedNoteId}
                isPlaying={playingNoteIds?.has(note.id)}
                onClick={(e) => handleNoteClick(note.id, e)}
                onDelete={() => handleNoteDelete(note.id)}
                onDurationChange={(durationBeats) =>
                  handleNoteDurationChange(note.id, durationBeats)
                }
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              />
            );
          })}
        </div>
        </div>
      </div>

      {/* Velocity lane (MVP: velocity only, pitch bend/mod wheel/sustain deferred) */}
      <VelocityLane
        notes={notes}
        selectedNoteId={selectedNoteId}
        totalBeats={totalBeats}
        beatWidth={BEAT_WIDTH}
        keyboardWidth={KEYBOARD_WIDTH}
        onVelocityChange={handleVelocityChange}
      />
    </div>
  );
}
