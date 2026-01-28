import type { ChordType } from '../utils/musicTheory';
import './ChordPalette.css';

// Re-export for convenience
export type { ChordType };

interface ChordPaletteProps {
  selected: ChordType;
  onSelect: (type: ChordType) => void;
}

const CHORD_OPTIONS: { type: ChordType; label: string }[] = [
  { type: 'none', label: 'Single' },
  { type: 'major', label: 'Major' },
  { type: 'minor', label: 'Minor' },
  { type: 'dom7', label: '7th' },
];

export function ChordPalette({ selected, onSelect }: ChordPaletteProps) {
  return (
    <div className="chord-palette">
      <span className="chord-label">Chord:</span>
      {CHORD_OPTIONS.map(({ type, label }) => (
        <button
          key={type}
          className={`chord-btn ${selected === type ? 'active' : ''}`}
          onClick={() => onSelect(type)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
