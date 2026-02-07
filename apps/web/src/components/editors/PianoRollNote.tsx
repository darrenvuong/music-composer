/**
 * Individual note rectangle component for the piano roll.
 * Supports selection, deletion, and duration resize via drag handle.
 */
import { useState, useCallback } from 'react';
import type { PianoRollNote } from 'music-engine';

interface PianoRollNoteComponentProps {
  /** The note data */
  note: PianoRollNote;
  /** X position in pixels */
  x: number;
  /** Y position in pixels */
  y: number;
  /** Width in pixels */
  width: number;
  /** Height in pixels */
  height: number;
  /** Width of one beat in pixels */
  beatWidth: number;
  /** Whether this note is selected */
  isSelected: boolean;
  /** Whether this note is currently playing */
  isPlaying?: boolean;
  /** Click handler */
  onClick: (e: React.MouseEvent) => void;
  /** Delete handler */
  onDelete: () => void;
  /** Duration change handler */
  onDurationChange: (durationBeats: number) => void;
  /** Called when drag starts */
  onDragStart?: () => void;
  /** Called when drag ends */
  onDragEnd?: () => void;
}

/** Minimum note width in pixels */
const MIN_NOTE_WIDTH = 10;

/** Minimum duration in beats (16th note) */
const MIN_DURATION_BEATS = 0.25;

export function PianoRollNoteComponent({
  note,
  x,
  y,
  width,
  height,
  beatWidth,
  isSelected,
  isPlaying,
  onClick,
  onDelete,
  onDurationChange,
  onDragStart,
  onDragEnd,
}: PianoRollNoteComponentProps) {
  const [isResizing, setIsResizing] = useState(false);
  const [resizeWidth, setResizeWidth] = useState(width);

  // Handle resize drag start
  const handleResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      setIsResizing(true);
      setResizeWidth(width);
      onDragStart?.();

      const startX = e.clientX;
      const startWidth = width;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const newWidth = Math.max(MIN_NOTE_WIDTH, startWidth + delta);
        setResizeWidth(newWidth);
      };

      const handleMouseUp = (upEvent: MouseEvent) => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        setIsResizing(false);
        onDragEnd?.();

        // Convert width back to duration in beats
        const delta = upEvent.clientX - startX;
        const newWidth = Math.max(MIN_NOTE_WIDTH, startWidth + delta);
        const durationBeats = newWidth / beatWidth;

        // Quantize to nearest 16th note (0.25 beats)
        const quantizedBeats = Math.round(durationBeats * 4) / 4;
        onDurationChange(Math.max(MIN_DURATION_BEATS, quantizedBeats));
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [width, beatWidth, onDurationChange, onDragStart, onDragEnd]
  );

  // Handle keyboard events for deletion
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDelete();
      }
    },
    [onDelete]
  );

  const displayWidth = isResizing ? resizeWidth : width;

  // Velocity affects opacity (higher velocity = more opaque)
  const velocity = note.velocity ?? 80;
  const opacity = 0.5 + (velocity / 127) * 0.5;

  return (
    <div
      className={`piano-roll-note ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      style={{
        left: x,
        top: y,
        width: displayWidth - 2, // Account for border
        height: height - 2, // Account for border
        opacity,
      }}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      tabIndex={isSelected ? 0 : -1}
      role="button"
      aria-label={`Note at beat ${note.startBeat}, velocity ${velocity}`}
    >
      {/* Resize handle on right edge */}
      <div className="note-resize-handle" onMouseDown={handleResizeStart} />
    </div>
  );
}
