import { useState, useCallback, useMemo } from 'react';
import { createNote } from 'music-engine';
import { quantizeDuration } from 'creative-input';
import type { Pitch, Duration, NoteElement } from 'types';
import type { DetectedPitchEvent } from '../../hooks/usePitchDetection';
import './HummingReview.css';

interface ReviewNote {
  id: string;
  pitch: Pitch;
  durationMs: number;
}

interface HummingReviewProps {
  /** Array of detected pitch events from recording */
  detectedNotes: DetectedPitchEvent[];
  /** Called when user accepts the notes */
  onAccept: (notes: NoteElement[]) => void;
  /** Called when user cancels the review */
  onCancel: () => void;
  /** Default duration for notes (from toolbar) */
  defaultDuration: Duration;
  /** BPM for duration quantization (default 120) */
  bpm?: number;
}

// Pitch step order for semitone calculations
const PITCH_STEPS: Pitch['step'][] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONES_FROM_C = [0, 2, 4, 5, 7, 9, 11]; // C, D, E, F, G, A, B

/**
 * Convert pitch to semitone number (C0 = 0, C#0 = 1, etc.)
 */
function pitchToSemitone(pitch: Pitch): number {
  const stepIndex = PITCH_STEPS.indexOf(pitch.step);
  const baseSemitone = SEMITONES_FROM_C[stepIndex];
  return pitch.octave * 12 + baseSemitone + (pitch.alter ?? 0);
}

/**
 * Convert semitone number back to pitch
 */
function semitoneToPitch(semitone: number): Pitch {
  const octave = Math.floor(semitone / 12);
  const noteInOctave = semitone % 12;

  // Find the closest natural note
  let stepIndex = 0;
  let alter: Pitch['alter'] = 0;

  for (let i = 0; i < SEMITONES_FROM_C.length; i++) {
    if (SEMITONES_FROM_C[i] === noteInOctave) {
      stepIndex = i;
      alter = 0;
      break;
    } else if (SEMITONES_FROM_C[i] === noteInOctave - 1) {
      // Sharp of previous note
      stepIndex = i;
      alter = 1;
      break;
    } else if (i > 0 && SEMITONES_FROM_C[i] === noteInOctave + 1) {
      // Flat of next note (prefer sharps)
      stepIndex = i;
      alter = -1;
      break;
    }
  }

  // Handle edge case where we're at the end
  if (alter === 0 && SEMITONES_FROM_C[stepIndex] !== noteInOctave) {
    // Must be a sharp
    for (let i = 0; i < SEMITONES_FROM_C.length; i++) {
      if (SEMITONES_FROM_C[i] + 1 === noteInOctave) {
        stepIndex = i;
        alter = 1;
        break;
      }
    }
  }

  return {
    step: PITCH_STEPS[stepIndex],
    octave,
    alter: alter !== 0 ? alter : undefined,
  };
}

/**
 * Format pitch to display string (e.g., "C4", "F#5")
 */
function formatPitch(pitch: Pitch): string {
  const alterSymbol = pitch.alter === 1 ? '#' : pitch.alter === -1 ? 'b' : '';
  return `${pitch.step}${alterSymbol}${pitch.octave}`;
}

/**
 * Format duration in milliseconds to readable string.
 */
function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Component for reviewing and editing detected humming notes before adding to composition.
 */
export function HummingReview({
  detectedNotes,
  onAccept,
  onCancel,
  defaultDuration,
  bpm = 120,
}: HummingReviewProps) {
  // Convert detected pitch events to editable notes
  const initialNotes: ReviewNote[] = useMemo(() => {
    return detectedNotes.map((event, index) => ({
      id: `note-${index}`,
      pitch: event.pitch,
      durationMs: event.duration,
    }));
  }, [detectedNotes]);

  const [editedNotes, setEditedNotes] = useState<ReviewNote[]>(initialNotes);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Get the currently selected note
  const selectedNote = useMemo(() => {
    return editedNotes.find(note => note.id === selectedNoteId) ?? null;
  }, [editedNotes, selectedNoteId]);

  // Select a note for editing
  const handleNoteClick = useCallback((noteId: string) => {
    setSelectedNoteId(prev => prev === noteId ? null : noteId);
  }, []);

  // Adjust pitch of selected note by semitones
  const adjustPitch = useCallback((semitones: number) => {
    if (!selectedNoteId) return;

    setEditedNotes(notes => notes.map(note => {
      if (note.id !== selectedNoteId) return note;

      const currentSemitone = pitchToSemitone(note.pitch);
      const newSemitone = Math.max(0, Math.min(127, currentSemitone + semitones));
      const newPitch = semitoneToPitch(newSemitone);

      return { ...note, pitch: newPitch };
    }));
  }, [selectedNoteId]);

  // Delete selected note
  const deleteSelectedNote = useCallback(() => {
    if (!selectedNoteId) return;

    setEditedNotes(notes => notes.filter(note => note.id !== selectedNoteId));
    setSelectedNoteId(null);
  }, [selectedNoteId]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    onCancel();
  }, [onCancel]);

  // Handle accept - convert to NoteElements and call onAccept
  const handleAccept = useCallback(() => {
    const msPerBeat = 60000 / bpm;

    const noteElements: NoteElement[] = editedNotes.map(note => {
      // Convert duration in ms to beats, then quantize
      const beatsValue = note.durationMs / msPerBeat;
      const quantizedDuration = quantizeDuration(beatsValue);

      // Use quantized duration if reasonable, otherwise use default
      const duration = beatsValue > 0.1 ? quantizedDuration : defaultDuration;

      return createNote(note.pitch, duration);
    });

    onAccept(noteElements);
  }, [editedNotes, bpm, defaultDuration, onAccept]);

  return (
    <div className="humming-review">
      <div className="review-header">
        <h3>Review Detected Notes</h3>
        <p className="review-hint">Click a note to edit or delete it</p>
      </div>

      {/* Notes timeline */}
      <div className="notes-timeline">
        {editedNotes.length === 0 ? (
          <div className="no-notes">No notes detected</div>
        ) : (
          editedNotes.map((note) => (
            <div
              key={note.id}
              className={`review-note ${selectedNoteId === note.id ? 'selected' : ''}`}
              onClick={() => handleNoteClick(note.id)}
            >
              <span className="note-pitch">{formatPitch(note.pitch)}</span>
              <span className="note-duration">{formatDuration(note.durationMs)}</span>
            </div>
          ))
        )}
      </div>

      {/* Note editor (shown when a note is selected) */}
      {selectedNote && (
        <div className="note-editor">
          <h4>Edit Note</h4>
          <div className="pitch-adjust">
            <button
              className="adjust-btn"
              onClick={() => adjustPitch(-12)}
              title="Down octave"
            >
              --
            </button>
            <button
              className="adjust-btn"
              onClick={() => adjustPitch(-1)}
              title="Down semitone"
            >
              -
            </button>
            <span className="current-pitch">{formatPitch(selectedNote.pitch)}</span>
            <button
              className="adjust-btn"
              onClick={() => adjustPitch(+1)}
              title="Up semitone"
            >
              +
            </button>
            <button
              className="adjust-btn"
              onClick={() => adjustPitch(+12)}
              title="Up octave"
            >
              ++
            </button>
          </div>
          <button onClick={deleteSelectedNote} className="delete-btn">
            Delete Note
          </button>
        </div>
      )}

      {/* Action buttons */}
      <div className="review-actions">
        <button onClick={handleCancel} className="cancel-btn">
          Cancel
        </button>
        <button
          onClick={handleAccept}
          className="accept-btn"
          disabled={editedNotes.length === 0}
        >
          Add {editedNotes.length} Note{editedNotes.length !== 1 ? 's' : ''}
        </button>
      </div>
    </div>
  );
}
