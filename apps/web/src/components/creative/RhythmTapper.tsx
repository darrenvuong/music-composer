import { useCallback, useRef, useEffect, useState } from 'react';
import { useRhythmTap } from '../../hooks/useRhythmTap';
import type { Duration } from 'types';
import './RhythmTapper.css';

interface RhythmTapperProps {
  /** Callback when rhythm input is complete - receives quantized durations */
  onRhythmInput: (durations: Duration[]) => void;
  /** Initial BPM (default: 120) */
  initialBPM?: number;
  /** Disable tapping interaction */
  disabled?: boolean;
}

/**
 * Format duration for display (e.g., "1/4" for quarter note)
 */
function formatDuration(duration: Duration): string {
  return `${duration.numerator}/${duration.denominator}`;
}

/**
 * Get duration name for display
 */
function getDurationName(duration: Duration): string {
  const value = duration.numerator / duration.denominator;

  // Common durations
  if (value === 1) return 'whole';
  if (value === 0.75) return 'd. half';
  if (value === 0.5) return 'half';
  if (value === 0.375) return 'd. quarter';
  if (value === 0.25) return 'quarter';
  if (value === 0.1875) return 'd. eighth';
  if (value === 0.125) return 'eighth';
  if (value === 0.09375) return 'd. 16th';
  if (value === 0.0625) return '16th';
  if (value === 0.03125) return '32nd';

  return formatDuration(duration);
}

/**
 * Rhythm tapping input component.
 * Allows users to tap a rhythm which is converted to quantized note durations.
 */
export function RhythmTapper({
  onRhythmInput,
  initialBPM = 120,
  disabled = false,
}: RhythmTapperProps) {
  const {
    bpm,
    setBPM,
    tapCount,
    durations,
    recordTap,
    clear,
    estimatedBPM,
    useEstimatedBPM,
  } = useRhythmTap({ initialBPM, autoEstimateBPM: false });

  const [isAnimating, setIsAnimating] = useState(false);
  const tapAreaRef = useRef<HTMLButtonElement>(null);

  // Handle tap
  const handleTap = useCallback(() => {
    if (disabled) return;

    recordTap();

    // Visual feedback animation
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 150);
  }, [disabled, recordTap]);

  // Handle keyboard shortcut for tapping (Space key)
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleTap();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, handleTap]);

  // Handle apply rhythm
  const handleApply = useCallback(() => {
    if (durations.length > 0) {
      onRhythmInput(durations);
      clear();
    }
  }, [durations, onRhythmInput, clear]);

  // Handle BPM input change
  const handleBPMChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setBPM(value);
    }
  }, [setBPM]);

  return (
    <div className={`rhythm-tapper ${disabled ? 'disabled' : ''}`}>
      <div className="rhythm-tapper-header">
        <span className="rhythm-tapper-title">Rhythm Tapper</span>
        <span className="tap-count">{tapCount} taps</span>
      </div>

      {/* BPM Control */}
      <div className="bpm-control">
        <label className="bpm-label">
          BPM:
          <input
            type="number"
            min={20}
            max={300}
            value={bpm}
            onChange={handleBPMChange}
            className="bpm-input"
            disabled={disabled}
          />
        </label>
        {estimatedBPM !== null && tapCount >= 2 && (
          <button
            className="use-estimated-btn"
            onClick={useEstimatedBPM}
            disabled={disabled}
            title={`Use estimated BPM: ${Math.round(estimatedBPM)}`}
          >
            Use ~{Math.round(estimatedBPM)}
          </button>
        )}
      </div>

      {/* Tap Area */}
      <button
        ref={tapAreaRef}
        className={`tap-area ${isAnimating ? 'tapped' : ''}`}
        onMouseDown={handleTap}
        onTouchStart={(e) => {
          e.preventDefault();
          handleTap();
        }}
        disabled={disabled}
        aria-label="Tap to input rhythm"
      >
        <span className="tap-instruction">
          {tapCount === 0
            ? 'Tap here or press Space'
            : `Tap ${tapCount}`}
        </span>
        <span className="tap-hint">
          {tapCount < 2
            ? 'Tap at least twice to create a rhythm'
            : `${durations.length} duration${durations.length !== 1 ? 's' : ''} recorded`}
        </span>
      </button>

      {/* Duration Preview */}
      {durations.length > 0 && (
        <div className="duration-preview">
          <span className="preview-label">Durations:</span>
          <div className="duration-list">
            {durations.map((d, i) => (
              <span key={i} className="duration-item" title={formatDuration(d)}>
                {getDurationName(d)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="rhythm-tapper-actions">
        <button
          className="clear-btn"
          onClick={clear}
          disabled={disabled || tapCount === 0}
        >
          Clear
        </button>
        <button
          className="apply-btn"
          onClick={handleApply}
          disabled={disabled || durations.length === 0}
        >
          Apply Rhythm
        </button>
      </div>
    </div>
  );
}
