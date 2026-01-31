import type { Duration } from 'types';
import { DURATION_OPTIONS } from 'music-engine';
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
        {DURATION_OPTIONS.map(({ symbol, value }) => (
          <button
            key={symbol}
            className={`toolbar-btn ${
              selectedDuration.denominator === value.denominator ? 'active' : ''
            }`}
            onClick={() => onDurationSelect(value)}
          >
            {symbol}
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
