import type { Duration } from 'types';
import './Toolbar.css';

interface ToolbarProps {
  selectedDuration: Duration;
  onDurationSelect: (duration: Duration) => void;
  isRestMode: boolean;
  onRestModeToggle: () => void;
  isDotted: boolean;
  onDottedToggle: () => void;
  onDelete?: () => void;
}

const DURATIONS: { label: string; duration: Duration }[] = [
  { label: '1', duration: { numerator: 1, denominator: 1 } },
  { label: '2', duration: { numerator: 1, denominator: 2 } },
  { label: '4', duration: { numerator: 1, denominator: 4 } },
  { label: '8', duration: { numerator: 1, denominator: 8 } },
  { label: '16', duration: { numerator: 1, denominator: 16 } },
];

export function Toolbar({
  selectedDuration,
  onDurationSelect,
  isRestMode,
  onRestModeToggle,
  isDotted,
  onDottedToggle,
  onDelete,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar-group">
        {DURATIONS.map(({ label, duration }) => (
          <button
            key={label}
            className={`toolbar-btn ${
              selectedDuration.denominator === duration.denominator ? 'active' : ''
            }`}
            onClick={() => onDurationSelect(duration)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className={`toolbar-btn ${!isRestMode ? 'active' : ''}`}
          onClick={() => isRestMode && onRestModeToggle()}
        >
          Note
        </button>
        <button
          className={`toolbar-btn ${isRestMode ? 'active' : ''}`}
          onClick={() => !isRestMode && onRestModeToggle()}
        >
          Rest
        </button>
      </div>

      <div className="toolbar-divider" />

      <button
        className={`toolbar-btn ${isDotted ? 'active' : ''}`}
        onClick={onDottedToggle}
      >
        Dot
      </button>

      <div className="toolbar-divider" />

      <button className="toolbar-btn delete" onClick={onDelete}>
        Delete
      </button>
    </div>
  );
}
