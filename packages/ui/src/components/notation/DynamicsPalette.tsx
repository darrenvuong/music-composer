import type { Dynamic } from 'types';
import './DynamicsPalette.css';

interface DynamicsPaletteProps {
  selectedElementId: string | null;
  currentDynamic: Dynamic | null;
  onSelectDynamic: (dynamic: Dynamic | null) => void;
}

const DYNAMIC_OPTIONS: { type: Dynamic; label: string }[] = [
  { type: 'ppp', label: 'ppp' },
  { type: 'pp', label: 'pp' },
  { type: 'p', label: 'p' },
  { type: 'mp', label: 'mp' },
  { type: 'mf', label: 'mf' },
  { type: 'f', label: 'f' },
  { type: 'ff', label: 'ff' },
  { type: 'fff', label: 'fff' },
];

export function DynamicsPalette({
  selectedElementId,
  currentDynamic,
  onSelectDynamic,
}: DynamicsPaletteProps) {
  const isDisabled = !selectedElementId;

  return (
    <div className={`dynamics-palette ${isDisabled ? 'disabled' : ''}`}>
      <span className="dynamics-label">Dynamics:</span>
      {DYNAMIC_OPTIONS.map(({ type, label }) => {
        const isActive = currentDynamic === type;
        return (
          <button
            key={type}
            className={`dynamics-btn ${isActive ? 'active' : ''}`}
            onClick={() => onSelectDynamic(isActive ? null : type)}
            disabled={isDisabled}
            title={label}
          >
            {label}
          </button>
        );
      })}
      {isDisabled && (
        <span className="dynamics-hint">Select a note to set dynamics</span>
      )}
    </div>
  );
}
