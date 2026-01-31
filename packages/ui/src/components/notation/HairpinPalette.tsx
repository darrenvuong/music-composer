import type { HairpinDirection, Dynamic } from 'types';
import './HairpinPalette.css';

interface HairpinPaletteProps {
  selectedElementId: string | null;
  selectedElementBeat: number | null;
  pendingHairpin: { direction: HairpinDirection; startBeat: number } | null;
  onStartHairpin: (direction: HairpinDirection) => void;
  onCancelHairpin: () => void;
  onCompleteHairpin: (targetDynamic?: Dynamic) => void;
}

const HAIRPIN_OPTIONS: { direction: HairpinDirection; label: string; symbol: string }[] = [
  { direction: 'crescendo', label: 'Crescendo', symbol: '<' },
  { direction: 'diminuendo', label: 'Diminuendo', symbol: '>' },
];

export function HairpinPalette({
  selectedElementId,
  selectedElementBeat,
  pendingHairpin,
  onStartHairpin,
  onCancelHairpin,
  onCompleteHairpin,
}: HairpinPaletteProps) {
  const isDisabled = !selectedElementId || selectedElementBeat === null;

  // If we have a pending hairpin and user selected a different note, show complete button
  const canComplete = pendingHairpin && selectedElementBeat !== null && selectedElementBeat > pendingHairpin.startBeat;

  return (
    <div className={`hairpin-palette ${isDisabled && !pendingHairpin ? 'disabled' : ''}`}>
      <span className="hairpin-label">Hairpins:</span>

      {!pendingHairpin ? (
        // Show direction buttons when not in selection mode
        <>
          {HAIRPIN_OPTIONS.map(({ direction, label, symbol }) => (
            <button
              key={direction}
              className="hairpin-btn"
              onClick={() => onStartHairpin(direction)}
              disabled={isDisabled}
              title={`Add ${label} starting from selected note`}
            >
              <span className="hairpin-symbol">{symbol}</span>
              <span className="hairpin-text">{label}</span>
            </button>
          ))}
          {isDisabled && (
            <span className="hairpin-hint">Select a note to add hairpin</span>
          )}
        </>
      ) : (
        // Show completion UI when in selection mode
        <div className="hairpin-pending">
          <span className="hairpin-pending-label">
            {pendingHairpin.direction === 'crescendo' ? 'Crescendo' : 'Diminuendo'} from beat {pendingHairpin.startBeat.toFixed(1)}
          </span>
          {canComplete ? (
            <button
              className="hairpin-btn complete"
              onClick={() => onCompleteHairpin()}
              title="Complete hairpin to selected note"
            >
              Complete to beat {selectedElementBeat?.toFixed(1)}
            </button>
          ) : (
            <span className="hairpin-instruction">Click a later note to complete</span>
          )}
          <button
            className="hairpin-btn cancel"
            onClick={onCancelHairpin}
            title="Cancel hairpin"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
