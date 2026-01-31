import { useCallback, useMemo } from 'react';
import { usePitchDetection, type DetectedPitchEvent } from '../../hooks/usePitchDetection';
import type { Pitch } from 'types';
import './HummingRecorder.css';

interface HummingRecorderProps {
  /** Callback when recording is complete with detected pitches */
  onRecordingComplete?: (events: DetectedPitchEvent[]) => void;
  /** Callback for each detected note (for live input) */
  onNoteDetected?: (pitch: Pitch) => void;
  /** Minimum clarity threshold (0-1, default 0.9) */
  clarityThreshold?: number;
  /** Disable the recorder */
  disabled?: boolean;
}

/**
 * Format pitch to display string (e.g., "C4", "F#5")
 */
function formatPitch(pitch: Pitch | null): string {
  if (!pitch) return '--';

  const alterSymbol = pitch.alter === 1 ? '#' : pitch.alter === -1 ? 'b' : '';
  return `${pitch.step}${alterSymbol}${pitch.octave}`;
}

/**
 * Get tuning indicator direction based on cents deviation.
 */
function getTuningIndicator(cents: number): { symbol: string; color: string } {
  const absCents = Math.abs(cents);

  if (absCents < 10) {
    return { symbol: '=', color: 'var(--tuning-perfect)' };
  } else if (absCents < 25) {
    if (cents > 0) {
      return { symbol: '+', color: 'var(--tuning-slight)' };
    } else {
      return { symbol: '-', color: 'var(--tuning-slight)' };
    }
  } else {
    if (cents > 0) {
      return { symbol: '++', color: 'var(--tuning-off)' };
    } else {
      return { symbol: '--', color: 'var(--tuning-off)' };
    }
  }
}

/**
 * Format duration in milliseconds to readable string.
 */
function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Humming recorder component for voice-based music input.
 * Detects pitches from microphone input and records them.
 */
export function HummingRecorder({
  onRecordingComplete,
  onNoteDetected,
  clarityThreshold = 0.9,
  disabled = false,
}: HummingRecorderProps) {
  const {
    state,
    currentPitch,
    recordedPitches,
    isRecording,
    error,
    start,
    stop,
    startRecording,
    stopRecording,
    clearRecording,
  } = usePitchDetection({ clarityThreshold });

  // Track last detected pitch to avoid duplicate callbacks
  const lastPitchRef = useMemo(() => ({ pitch: null as Pitch | null }), []);

  // Handle note detection callback
  const handleNoteDetected = useCallback(() => {
    if (!onNoteDetected || !currentPitch?.pitch) return;

    const pitch = currentPitch.pitch;
    const last = lastPitchRef.pitch;

    // Only callback if pitch changed
    if (!last || last.step !== pitch.step || last.octave !== pitch.octave || last.alter !== pitch.alter) {
      lastPitchRef.pitch = pitch;
      onNoteDetected(pitch);
    }
  }, [currentPitch, onNoteDetected, lastPitchRef]);

  // Call note detected when pitch changes
  if (currentPitch?.pitch) {
    handleNoteDetected();
  }

  // Handle microphone button click
  const handleMicClick = useCallback(async () => {
    if (state === 'idle' || state === 'error') {
      await start();
    } else {
      stop();
    }
  }, [state, start, stop]);

  // Handle record button click
  const handleRecordClick = useCallback(() => {
    if (isRecording) {
      const events = stopRecording();
      onRecordingComplete?.(events);
    } else {
      startRecording();
    }
  }, [isRecording, stopRecording, startRecording, onRecordingComplete]);

  // Handle clear button click
  const handleClearClick = useCallback(() => {
    clearRecording();
    lastPitchRef.pitch = null;
  }, [clearRecording, lastPitchRef]);

  const isActive = state === 'active';
  const tuningIndicator = currentPitch ? getTuningIndicator(currentPitch.centsDeviation) : null;

  return (
    <div className={`humming-recorder ${disabled ? 'disabled' : ''}`}>
      {/* Header with controls */}
      <div className="humming-header">
        <h3>Humming Input</h3>
        <div className="humming-controls">
          {/* Microphone toggle */}
          <button
            className={`mic-button ${isActive ? 'active' : ''} ${state === 'error' ? 'error' : ''}`}
            onClick={handleMicClick}
            disabled={disabled || state === 'requesting'}
            title={isActive ? 'Stop microphone' : 'Start microphone'}
            aria-label={isActive ? 'Stop microphone' : 'Start microphone'}
          >
            <span className="mic-icon">{isActive ? '||' : (state === 'error' ? '!' : 'O')}</span>
          </button>

          {/* Record button (only shown when mic is active) */}
          {isActive && (
            <button
              className={`record-button ${isRecording ? 'recording' : ''}`}
              onClick={handleRecordClick}
              disabled={disabled}
              title={isRecording ? 'Stop recording' : 'Start recording'}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            >
              <span className="record-icon">{isRecording ? 'REC' : 'REC'}</span>
            </button>
          )}

          {/* Clear button (only shown when there are recorded pitches) */}
          {recordedPitches.length > 0 && !isRecording && (
            <button
              className="clear-button"
              onClick={handleClearClick}
              disabled={disabled}
              title="Clear recording"
              aria-label="Clear recording"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="humming-error">
          <span className="error-icon">!</span>
          <span className="error-text">{error}</span>
        </div>
      )}

      {/* Status message */}
      {state === 'requesting' && (
        <div className="humming-status">Requesting microphone access...</div>
      )}

      {/* Real-time pitch display */}
      {isActive && (
        <div className="pitch-display">
          <div className="current-pitch">
            <span className="pitch-note">{formatPitch(currentPitch?.pitch ?? null)}</span>
            {currentPitch && tuningIndicator && (
              <span
                className="pitch-tuning"
                style={{ color: tuningIndicator.color }}
              >
                {tuningIndicator.symbol}
              </span>
            )}
          </div>
          {currentPitch && (
            <div className="pitch-details">
              <span className="pitch-frequency">
                {currentPitch.frequency.toFixed(1)} Hz
              </span>
              <span className="pitch-cents">
                {currentPitch.centsDeviation >= 0 ? '+' : ''}{currentPitch.centsDeviation.toFixed(0)} cents
              </span>
              <span className="pitch-clarity">
                {(currentPitch.clarity * 100).toFixed(0)}% clarity
              </span>
            </div>
          )}
          {!currentPitch && (
            <div className="pitch-hint">
              Hum or sing a note...
            </div>
          )}
        </div>
      )}

      {/* Recording indicator */}
      {isRecording && (
        <div className="recording-indicator">
          <span className="recording-dot"></span>
          <span className="recording-text">Recording ({recordedPitches.length} notes)</span>
        </div>
      )}

      {/* Recorded pitches list */}
      {recordedPitches.length > 0 && !isRecording && (
        <div className="recorded-pitches">
          <h4>Recorded Notes ({recordedPitches.length})</h4>
          <div className="pitch-list">
            {recordedPitches.map((event, index) => (
              <div key={index} className="recorded-pitch">
                <span className="pitch-index">{index + 1}</span>
                <span className="pitch-name">{formatPitch(event.pitch)}</span>
                <span className="pitch-duration">{formatDuration(event.duration)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Idle state hint */}
      {state === 'idle' && (
        <div className="humming-hint">
          Click the microphone button to start pitch detection
        </div>
      )}
    </div>
  );
}
