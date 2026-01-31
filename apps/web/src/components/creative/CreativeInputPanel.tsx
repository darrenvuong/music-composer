import { useState } from 'react';
import { PianoKeyboard } from './PianoKeyboard';
import { HummingRecorder } from './HummingRecorder';
import { RhythmTapper } from './RhythmTapper';
import type { Pitch, Duration } from 'types';
import type { DetectedPitchEvent } from '../../hooks/usePitchDetection';
import './CreativeInputPanel.css';

type TabType = 'piano' | 'humming' | 'rhythm';

interface CreativeInputPanelProps {
  /** Callback when a note is input via piano */
  onNoteInput: (pitch: Pitch) => void;
  /** Callback when humming recording is complete */
  onHummingComplete: (events: DetectedPitchEvent[]) => void;
  /** Callback when rhythm input is complete */
  onRhythmComplete: (durations: Duration[]) => void;
  /** Currently selected duration (for display purposes) */
  selectedDuration: Duration;
  /** Whether the panel is open */
  isOpen: boolean;
  /** Callback to close the panel */
  onClose: () => void;
  /** Whether input is disabled (e.g., during playback) */
  disabled?: boolean;
}

/**
 * Unified creative input panel with tabs for piano, humming, and rhythm input.
 */
export function CreativeInputPanel({
  onNoteInput,
  onHummingComplete,
  onRhythmComplete,
  isOpen,
  onClose,
  disabled = false,
}: CreativeInputPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('piano');

  if (!isOpen) return null;

  return (
    <div className="creative-input-panel">
      <div className="panel-header">
        <h3>Creative Input</h3>
        <button
          className="close-btn"
          onClick={onClose}
          aria-label="Close creative input panel"
        >
          X
        </button>
      </div>

      <div className="tab-navigation">
        <button
          className={`tab-btn ${activeTab === 'piano' ? 'active' : ''}`}
          onClick={() => setActiveTab('piano')}
        >
          Piano
        </button>
        <button
          className={`tab-btn ${activeTab === 'humming' ? 'active' : ''}`}
          onClick={() => setActiveTab('humming')}
        >
          Humming
        </button>
        <button
          className={`tab-btn ${activeTab === 'rhythm' ? 'active' : ''}`}
          onClick={() => setActiveTab('rhythm')}
        >
          Rhythm
        </button>
      </div>

      <div className="panel-content">
        {activeTab === 'piano' && (
          <PianoKeyboard
            onNoteInput={onNoteInput}
            disabled={disabled}
          />
        )}
        {activeTab === 'humming' && (
          <HummingRecorder
            onRecordingComplete={onHummingComplete}
            onNoteDetected={onNoteInput}
            disabled={disabled}
          />
        )}
        {activeTab === 'rhythm' && (
          <RhythmTapper
            onRhythmInput={onRhythmComplete}
            disabled={disabled}
          />
        )}
      </div>
    </div>
  );
}
