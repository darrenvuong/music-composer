import './DebugPanel.css';

interface DebugPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
  totalNotesInModel: number;
  notesRenderedCount: number;
  notesPlayedCount: number;
  isPlaying: boolean;
  isPaused: boolean;
}

export function DebugPanel({
  isOpen,
  onClose,
  onOpen,
  totalNotesInModel,
  notesRenderedCount,
  notesPlayedCount,
  isPlaying,
  isPaused,
}: DebugPanelProps) {
  const allCountsMatch =
    totalNotesInModel === notesRenderedCount &&
    notesRenderedCount === notesPlayedCount;

  if (!isOpen) {
    return (
      <button
        onClick={onOpen}
        className="debug-panel-toggle"
      >
        Debug
      </button>
    );
  }

  return (
    <div className="debug-panel">
      <div className="debug-panel-header">
        <span className="debug-panel-title">Note Count Debug</span>
        <button
          onClick={onClose}
          className="debug-panel-close"
        >
          ×
        </button>
      </div>
      <div className="debug-panel-grid">
        <span className="debug-label">Model:</span>
        <span className="debug-value">{totalNotesInModel}</span>
        <span className="debug-label">Rendered:</span>
        <span className="debug-value">{notesRenderedCount}</span>
        <span className="debug-label">Played:</span>
        <span className="debug-value">{notesPlayedCount}</span>
      </div>
      {!isPlaying && !isPaused && notesPlayedCount > 0 && (
        <div
          className={`debug-panel-status ${allCountsMatch ? 'success' : 'error'}`}
        >
          {allCountsMatch ? '✓ All counts match!' : '✗ Counts mismatch'}
        </div>
      )}
    </div>
  );
}
