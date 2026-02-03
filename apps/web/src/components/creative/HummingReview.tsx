import { useState, useCallback, useMemo } from 'react';
import { createNote, shiftPitchBySemitones, pitchToString } from 'music-engine';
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

      const newPitch = shiftPitchBySemitones(note.pitch, semitones);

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
              <span className="note-pitch">{pitchToString(note.pitch)}</span>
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
            <span className="current-pitch">{pitchToString(selectedNote.pitch)}</span>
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
