/**
 * Velocity editing lane for the piano roll.
 * Displays vertical bars for each note's velocity that can be dragged to adjust.
 * MVP: Velocity only. Pitch bend, mod wheel, and sustain pedal lanes deferred to future phase.
 */
import { useCallback } from 'react';
import type { PianoRollNote } from 'music-engine';

interface VelocityLaneProps {
  /** Notes to display velocity bars for */
  notes: PianoRollNote[];
  /** Currently selected note ID */
  selectedNoteId?: string;
  /** Total beats in the composition */
  totalBeats: number;
  /** Width of one beat in pixels */
  beatWidth: number;
  /** Width of the keyboard area (for alignment) */
  keyboardWidth: number;
  /** Callback when velocity changes */
  onVelocityChange: (noteId: string, velocity: number) => void;
}

/** Height of the velocity lane in pixels */
const LANE_HEIGHT = 80;

/** Padding at top/bottom of lane */
const LANE_PADDING = 4;

/** Usable height for velocity bars */
const BAR_MAX_HEIGHT = LANE_HEIGHT - LANE_PADDING * 2;

export function VelocityLane({
  notes,
  selectedNoteId,
  totalBeats,
  beatWidth,
  keyboardWidth,
  onVelocityChange,
}: VelocityLaneProps) {
  // Handle velocity bar drag
  const handleBarDrag = useCallback(
    (noteId: string, e: React.MouseEvent) => {
      e.preventDefault();
      const container = e.currentTarget.parentElement;
      if (!container) return;

      const rect = container.getBoundingClientRect();

      const updateVelocity = (clientY: number) => {
        const y = clientY - rect.top - LANE_PADDING;
        const normalizedY = Math.max(0, Math.min(BAR_MAX_HEIGHT, y));
        // Invert Y (top = high velocity, bottom = low velocity)
        const velocity = Math.round(((BAR_MAX_HEIGHT - normalizedY) / BAR_MAX_HEIGHT) * 126) + 1;
        const clampedVelocity = Math.max(1, Math.min(127, velocity));
        onVelocityChange(noteId, clampedVelocity);
      };

      updateVelocity(e.clientY);

      const handleMouseMove = (moveEvent: MouseEvent) => {
        updateVelocity(moveEvent.clientY);
      };

      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [onVelocityChange]
  );

  const gridWidth = totalBeats * beatWidth;

  return (
    <div className="velocity-lane">
      {/* Label */}
      <div className="velocity-label" style={{ width: keyboardWidth }}>
        <span className="velocity-label-text">Vel</span>
        <span className="velocity-range">1-127</span>
      </div>

      {/* Velocity grid with bars */}
      <div className="velocity-scroll">
        <div className="velocity-grid" style={{ width: gridWidth }}>
          {/* Guidelines for velocity levels */}
          <div
            className="velocity-guideline major"
            style={{ bottom: '25%' }}
            title="Velocity 32"
          />
          <div
            className="velocity-guideline major"
            style={{ bottom: '50%' }}
            title="Velocity 64"
          />
          <div
            className="velocity-guideline major"
            style={{ bottom: '75%' }}
            title="Velocity 96"
          />

          {/* Velocity bars for each note */}
          {notes.map((note) => {
            const velocity = note.velocity ?? 80;
            const height = (velocity / 127) * BAR_MAX_HEIGHT;
            const x = note.startBeat * beatWidth + beatWidth / 2; // Center on note position
            const isSelected = note.id === selectedNoteId;

            return (
              <div
                key={note.id}
                className={`velocity-bar ${isSelected ? 'selected' : ''}`}
                style={{
                  left: x,
                  height,
                  bottom: LANE_PADDING,
                }}
                onMouseDown={(e) => handleBarDrag(note.id, e)}
                title={`Velocity: ${velocity}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
