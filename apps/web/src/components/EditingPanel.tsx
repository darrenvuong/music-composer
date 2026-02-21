import type { Duration, ArticulationType, Dynamic, HairpinDirection } from 'types';
import type { ChordType } from 'music-engine';
import type { InstrumentType } from 'audio-bridge';
import { DURATION_OPTIONS } from 'music-engine';
import './EditingPanel.css';

interface EditingPanelProps {
  isOpen: boolean;
  onClose: () => void;

  // Duration state
  selectedDuration: Duration;
  onDurationSelect: (duration: Duration) => void;
  isRestMode: boolean;
  onRestModeToggle: () => void;
  isDotted: boolean;
  onDottedToggle: () => void;

  // Chord state
  chordType: ChordType;
  onChordTypeSelect: (type: ChordType) => void;

  // Articulation state
  selectedElementId: string | null;
  currentArticulations: ArticulationType[];
  onToggleArticulation: (art: ArticulationType) => void;

  // Dynamics state
  currentDynamic: Dynamic | null;
  onSelectDynamic: (dynamic: Dynamic | null) => void;

  // Hairpin state
  selectedElementBeat: number | null;
  pendingHairpin: { direction: HairpinDirection; startBeat: number } | null;
  onStartHairpin: (direction: HairpinDirection) => void;
  onCancelHairpin: () => void;
  onCompleteHairpin: (targetDynamic?: Dynamic) => void;

  // Settings
  tempo: number;
  onTempoChange: (tempo: number) => void;
  metronomeEnabled: boolean;
  onMetronomeToggle: () => void;
  selectedInstrument: InstrumentType;
  onInstrumentChange: (instrument: InstrumentType) => void;
  isInstrumentLoading: boolean;

  // Playback state (disables some controls)
  isPlaying: boolean;

  // Actions
  onDelete?: () => void;
  onPlaySelected?: () => void;
  isPlayingSelected?: boolean;
}

const CHORD_OPTIONS: { type: ChordType; label: string }[] = [
  { type: 'none', label: 'Single' },
  { type: 'major', label: 'Major' },
  { type: 'minor', label: 'Minor' },
  { type: 'dom7', label: '7th' },
];

const ARTICULATION_OPTIONS: { type: ArticulationType; label: string }[] = [
  { type: 'staccato', label: 'Staccato' },
  { type: 'staccatissimo', label: 'Staccatissimo' },
  { type: 'accent', label: 'Accent' },
  { type: 'tenuto', label: 'Tenuto' },
  { type: 'marcato', label: 'Marcato' },
  { type: 'fermata', label: 'Fermata' },
];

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

export function EditingPanel({
  isOpen,
  onClose,
  selectedDuration,
  onDurationSelect,
  isRestMode,
  onRestModeToggle,
  isDotted,
  onDottedToggle,
  chordType,
  onChordTypeSelect,
  selectedElementId,
  currentArticulations,
  onToggleArticulation,
  currentDynamic,
  onSelectDynamic,
  selectedElementBeat,
  pendingHairpin,
  onStartHairpin,
  onCancelHairpin,
  onCompleteHairpin,
  tempo,
  onTempoChange,
  metronomeEnabled,
  onMetronomeToggle,
  selectedInstrument,
  onInstrumentChange,
  isInstrumentLoading,
  isPlaying,
  onDelete,
  onPlaySelected,
  isPlayingSelected,
}: EditingPanelProps) {
  return (
    <div className={`editing-panel ${isOpen ? 'open' : ''}`}>
      <div className="editing-panel-header">
        <h3>Edit</h3>
        <button className="close-btn" onClick={onClose} aria-label="Close editing panel">
          &times;
        </button>
      </div>

      <div className="editing-panel-content">
        {/* Note Entry Section */}
        <section className="editing-section">
          <h4>Note Entry</h4>

          <div className="section-group">
            <label>Duration</label>
            <div className="button-grid">
              {DURATION_OPTIONS.map(({ symbol, value }) => (
                <button
                  key={symbol}
                  className={`edit-btn ${selectedDuration.denominator === value.denominator ? 'active' : ''}`}
                  onClick={() => onDurationSelect(value)}
                >
                  {symbol}
                </button>
              ))}
            </div>
          </div>

          <div className="section-group">
            <label>Type</label>
            <div className="button-row">
              <button
                className={`edit-btn ${!isRestMode ? 'active' : ''}`}
                onClick={() => isRestMode && onRestModeToggle()}
              >
                Note
              </button>
              <button
                className={`edit-btn ${isRestMode ? 'active' : ''}`}
                onClick={() => !isRestMode && onRestModeToggle()}
              >
                Rest
              </button>
              <button
                className={`edit-btn ${isDotted ? 'active' : ''}`}
                onClick={onDottedToggle}
              >
                Dot
              </button>
            </div>
          </div>

          <div className="section-group">
            <label>Chord</label>
            <div className="button-row">
              {CHORD_OPTIONS.map(({ type, label }) => (
                <button
                  key={type}
                  className={`edit-btn small ${chordType === type ? 'active' : ''}`}
                  onClick={() => onChordTypeSelect(type)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Expression Section */}
        <section className="editing-section">
          <h4>Expression</h4>

          <div className="section-group">
            <label>Articulation {!selectedElementId && <span className="hint">(select note)</span>}</label>
            <div className="button-grid">
              {ARTICULATION_OPTIONS.map(({ type, label }) => (
                <button
                  key={type}
                  className={`edit-btn small ${currentArticulations.includes(type) ? 'active' : ''}`}
                  onClick={() => onToggleArticulation(type)}
                  disabled={!selectedElementId}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="section-group">
            <label>Dynamics {!selectedElementId && <span className="hint">(select note)</span>}</label>
            <div className="button-grid">
              {DYNAMIC_OPTIONS.map(({ type, label }) => (
                <button
                  key={type}
                  className={`edit-btn small ${currentDynamic === type ? 'active' : ''}`}
                  onClick={() => onSelectDynamic(currentDynamic === type ? null : type)}
                  disabled={!selectedElementId}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="section-group">
            <label>Hairpin {!selectedElementId && <span className="hint">(select note)</span>}</label>
            {pendingHairpin ? (
              <div className="hairpin-pending">
                <span>
                  {pendingHairpin.direction === 'crescendo' ? 'Crescendo' : 'Diminuendo'} from beat {pendingHairpin.startBeat.toFixed(1)}
                </span>
                <div className="button-row">
                  <button
                    className="edit-btn small"
                    onClick={() => onCompleteHairpin()}
                    disabled={!selectedElementId || selectedElementBeat === null || selectedElementBeat <= pendingHairpin.startBeat}
                  >
                    End Here
                  </button>
                  <button className="edit-btn small" onClick={onCancelHairpin}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="button-row">
                <button
                  className="edit-btn"
                  onClick={() => onStartHairpin('crescendo')}
                  disabled={!selectedElementId}
                >
                  Crescendo
                </button>
                <button
                  className="edit-btn"
                  onClick={() => onStartHairpin('diminuendo')}
                  disabled={!selectedElementId}
                >
                  Diminuendo
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Settings Section */}
        <section className="editing-section">
          <h4>Settings</h4>

          <div className="section-group">
            <label>Tempo (BPM)</label>
            <input
              type="number"
              min={40}
              max={240}
              value={tempo}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 40 && val <= 240) {
                  onTempoChange(val);
                }
              }}
              disabled={isPlaying}
              className="tempo-input"
            />
          </div>

          <div className="section-group">
            <label>Metronome</label>
            <button
              className={`edit-btn ${metronomeEnabled ? 'active' : ''}`}
              onClick={onMetronomeToggle}
              disabled={isPlaying}
            >
              {metronomeEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="section-group">
            <label>Instrument</label>
            <select
              value={selectedInstrument}
              onChange={(e) => onInstrumentChange(e.target.value as InstrumentType)}
              disabled={isPlaying || isInstrumentLoading}
              className="instrument-select"
            >
              <option value="piano">Piano</option>
              <option value="electric-piano">Electric Piano</option>
              <option value="organ">Organ</option>
              <option value="strings">Strings</option>
              <option value="synth">Synth</option>
            </select>
            {isInstrumentLoading && <span className="loading-hint">Loading...</span>}
          </div>
        </section>

        {/* Actions Section */}
        <section className="editing-section">
          <h4>Actions</h4>
          <button
            className="edit-btn"
            onClick={onPlaySelected}
            disabled={!selectedElementId || isPlayingSelected}
          >
            {isPlayingSelected ? 'Playing...' : 'Play Selected'}
          </button>
          <button
            className="edit-btn delete-btn"
            onClick={onDelete}
            disabled={!selectedElementId}
          >
            Delete Selected
          </button>
        </section>
      </div>
    </div>
  );
}
