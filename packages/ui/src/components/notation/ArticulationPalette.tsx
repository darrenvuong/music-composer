import type { ArticulationType } from 'types';
import './ArticulationPalette.css';

interface ArticulationPaletteProps {
  selectedElementId: string | null;
  currentArticulations: ArticulationType[];
  onToggleArticulation: (articulation: ArticulationType) => void;
}

const ARTICULATION_OPTIONS: { type: ArticulationType; label: string; symbol: string }[] = [
  { type: 'staccato', label: 'Staccato', symbol: '.' },
  { type: 'accent', label: 'Accent', symbol: '>' },
  { type: 'tenuto', label: 'Tenuto', symbol: '–' },
  { type: 'marcato', label: 'Marcato', symbol: '^' },
  { type: 'staccatissimo', label: 'Staccatissimo', symbol: '▾' },
  { type: 'fermata', label: 'Fermata', symbol: '𝄐' },
];

export function ArticulationPalette({
  selectedElementId,
  currentArticulations,
  onToggleArticulation,
}: ArticulationPaletteProps) {
  const isDisabled = !selectedElementId;

  return (
    <div className={`articulation-palette ${isDisabled ? 'disabled' : ''}`}>
      <span className="articulation-label">Articulation:</span>
      {ARTICULATION_OPTIONS.map(({ type, label, symbol }) => {
        const isActive = currentArticulations.includes(type);
        return (
          <button
            key={type}
            className={`articulation-btn ${isActive ? 'active' : ''}`}
            onClick={() => onToggleArticulation(type)}
            disabled={isDisabled}
            title={label}
          >
            <span className="articulation-symbol">{symbol}</span>
          </button>
        );
      })}
      {isDisabled && (
        <span className="articulation-hint">Select a note to add articulations</span>
      )}
    </div>
  );
}
