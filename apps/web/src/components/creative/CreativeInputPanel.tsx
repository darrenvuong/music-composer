import { useState, useCallback } from 'react';
import { PianoKeyboard } from './PianoKeyboard';
import { HummingRecorder } from './HummingRecorder';
import { HummingReview } from './HummingReview';
import { RhythmTapper } from './RhythmTapper';
import type { Pitch, Duration, NoteElement } from 'types';
import type { DetectedPitchEvent } from '../../hooks/usePitchDetection';
import './CreativeInputPanel.css';

type TabType = 'piano' | 'humming' | 'rhythm';

// View state for humming tab
type HummingView = 'record' | 'review';

interface CreativeInputPanelProps {
  /** Callback when a note is input via piano */
  onNoteInput: (pitch: Pitch) => void;
  /** Callback when humming notes are accepted (after review) */
  onHummingAccept: (notes: NoteElement[]) => void;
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
  /** BPM for duration quantization (default 120) */
  bpm?: number;
}

/**
 * Unified creative input panel with tabs for piano, humming, and rhythm input.
 */
export function CreativeInputPanel({
  onNoteInput,
  onHummingAccept,
  onRhythmComplete,
  selectedDuration,
  isOpen,
  onClose,
  disabled = false,
  bpm = 120,
}: CreativeInputPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('piano');
  const [hummingView, setHummingView] = useState<HummingView>('record');
  const [detectedNotes, setDetectedNotes] = useState<DetectedPitchEvent[]>([]);

  // Handle recording complete - switch to review view
  const handleRecordingComplete = useCallback((events: DetectedPitchEvent[]) => {
    if (events.length > 0) {
      setDetectedNotes(events);
      setHummingView('review');
    }
  }, []);

  // Handle review accept - pass notes to parent and reset
  const handleReviewAccept = useCallback((notes: NoteElement[]) => {
    onHummingAccept(notes);
    setDetectedNotes([]);
    setHummingView('record');
  }, [onHummingAccept]);

  // Handle review cancel - go back to recording
  const handleReviewCancel = useCallback(() => {
    setDetectedNotes([]);
    setHummingView('record');
  }, []);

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
        {activeTab === 'humming' && hummingView === 'record' && (
          <HummingRecorder
            onRecordingComplete={handleRecordingComplete}
            onNoteDetected={onNoteInput}
            disabled={disabled}
          />
        )}
        {activeTab === 'humming' && hummingView === 'review' && (
          <HummingReview
            detectedNotes={detectedNotes}
            onAccept={handleReviewAccept}
            onCancel={handleReviewCancel}
            defaultDuration={selectedDuration}
            bpm={bpm}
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
