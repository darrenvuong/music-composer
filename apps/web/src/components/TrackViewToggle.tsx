import type { ViewMode, InstrumentFamily } from 'types';
import { useCompositionStore } from 'music-engine';
import './TrackViewToggle.css';

interface TrackViewToggleProps {
  trackId: string;
  currentView: ViewMode | undefined;
  instrumentFamily?: InstrumentFamily;
}

/**
 * Toggle button group for switching track view mode.
 *
 * Shows different options based on instrument type:
 * - Percussion instruments: Grid (drum sequencer) and Staff (notation)
 * - Other instruments: Staff (notation) and Piano (piano roll)
 */
export function TrackViewToggle({
  trackId,
  currentView = 'notation',
  instrumentFamily,
}: TrackViewToggleProps) {
  const setTrackView = useCompositionStore((s) => s.setTrackView);

  // Determine which views are available based on instrument
  const isPercussion = instrumentFamily === 'percussion';
  const views: Array<{ mode: ViewMode; label: string; icon: string }> = isPercussion
    ? [
        { mode: 'drum-grid', label: 'Grid', icon: '\u229E' }, // Unicode for circled plus
        { mode: 'notation', label: 'Staff', icon: '\u266B' }, // Double eighth notes
      ]
    : [
        { mode: 'notation', label: 'Staff', icon: '\u266B' }, // Double eighth notes
        { mode: 'piano-roll', label: 'Piano', icon: '\u25AC' }, // Rectangle
      ];

  return (
    <div className="track-view-toggle">
      {views.map(({ mode, label, icon }) => (
        <button
          key={mode}
          className={`view-toggle-btn ${currentView === mode ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation(); // Prevent track selection when clicking toggle
            setTrackView(trackId, mode);
          }}
          title={`Switch to ${label} view`}
        >
          <span className="view-icon">{icon}</span>
          <span className="view-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
