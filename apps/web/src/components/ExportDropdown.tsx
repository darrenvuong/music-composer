/**
 * Export dropdown component with MIDI, PDF, and Audio export options.
 */

import { useState, useRef, useCallback } from 'react';
import type { Composition } from 'types';
import { useExport, type AudioQuality } from '../hooks/useExport';
import { useClickOutside } from '../hooks/useClickOutside';
import { useOperationLock } from '../hooks/useOperationLock';
import { AudioPreview } from './AudioPreview';
import { StemExportModal } from './StemExportModal';
import './ExportDropdown.css';

interface ExportDropdownProps {
  composition: Composition;
  svgRef: React.RefObject<SVGElement | null>;
  /** Trigger composition playback (for recording frontend mix). Calls onComplete when done. */
  onTriggerPlayback?: (onComplete: () => void) => void;
}

// The backend studio render (server-side high-quality mix) is hidden unless a
// backend is explicitly configured via VITE_API_URL. The client-side mixed
// render below works without any backend. Functionality is preserved either way.
const BACKEND_AUDIO_EXPORT_ENABLED = Boolean(import.meta.env.VITE_API_URL);

export function ExportDropdown({ composition, svgRef, onTriggerPlayback }: ExportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showStemExport, setShowStemExport] = useState(false);
  const [audioFormat, setAudioFormat] = useState<'mp3' | 'wav'>('mp3');
  const [audioQuality, setAudioQuality] = useState<AudioQuality>('high');
  const [previewSource, setPreviewSource] = useState<'backend' | 'frontend' | 'mix'>('mix');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    isExporting,
    isRecording,
    progress,
    error,
    audioPreviewUrl,
    exportMidi,
    exportPdf,
    exportAudio,
    exportMixedAudio,
    startFrontendMixRecording,
    stopFrontendMixRecording,
    downloadPreviewedAudio,
    clearPreview,
  } = useExport();

  // Close dropdown on outside click
  useClickOutside(dropdownRef, useCallback(() => setIsOpen(false), []));

  // UI-level operation lock with cooldown for defense-in-depth against rapid double-clicks
  const { withLock } = useOperationLock({ cooldownMs: 500 });

  const handleMidiExport = () => {
    withLock(() => exportMidi(composition));
  };

  const handlePdfExport = () => {
    if (!svgRef.current) return;
    withLock(() => exportPdf(svgRef.current!, composition));
  };

  const handleMixedAudioExport = () => {
    clearPreview();
    setPreviewSource('mix');
    withLock(() => exportMixedAudio(composition, audioFormat));
  };

  const handleAudioExport = () => {
    clearPreview();
    setPreviewSource('backend');
    withLock(() => exportAudio(composition, audioFormat, audioQuality));
  };

  const handleRecordFrontendMix = async () => {
    if (!onTriggerPlayback) return;

    clearPreview();
    setPreviewSource('frontend');
    await startFrontendMixRecording();

    // Trigger playback — when it completes, stop recording
    onTriggerPlayback(() => {
      stopFrontendMixRecording(composition);
    });
  };

  return (
    <div ref={dropdownRef} className="export-dropdown">
      <button onClick={() => setIsOpen(!isOpen)} className="export-dropdown-btn">
        Export
      </button>

      {isOpen && (
        <div className="export-dropdown-menu">
          {/* MIDI Export */}
          <div className="export-dropdown-option">
            <button onClick={handleMidiExport} disabled={isExporting || isRecording}>
              Export MIDI
            </button>
          </div>

          {/* PDF Export */}
          <div className="export-dropdown-option">
            <button onClick={handlePdfExport} disabled={isExporting || isRecording}>
              Export PDF
            </button>
          </div>

          {/* Stem Export */}
          <div className="export-dropdown-option">
            <button
              onClick={() => {
                setShowStemExport(true);
                setIsOpen(false);
              }}
              disabled={isExporting || isRecording}
            >
              Export Stems
            </button>
          </div>

          <hr className="export-dropdown-divider" />

          {/* Audio Export — client-side mixed render (no backend required) */}
          <div className="export-dropdown-option export-dropdown-audio-section">
            <div className="export-dropdown-audio-controls">
              <select
                value={audioFormat}
                onChange={(e) => setAudioFormat(e.target.value as 'mp3' | 'wav')}
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV</option>
              </select>
            </div>
            <button onClick={handleMixedAudioExport} disabled={isExporting || isRecording}>
              {isExporting ? 'Rendering...' : 'Export Audio'}
            </button>
            <span className="export-dropdown-hint">Renders a full mix in your browser</span>
          </div>

          {/* Backend studio render — high-quality server-side mix.
              Hidden unless a backend is configured (VITE_API_URL). */}
          {BACKEND_AUDIO_EXPORT_ENABLED && (
            <div className="export-dropdown-option export-dropdown-audio-section">
              <div className="export-dropdown-audio-controls">
                <select
                  value={audioQuality}
                  onChange={(e) => setAudioQuality(e.target.value as AudioQuality)}
                >
                  <option value="standard">Standard (128k)</option>
                  <option value="high">High (192k)</option>
                  <option value="studio">Studio (320k)</option>
                </select>
              </div>
              <button onClick={handleAudioExport} disabled={isExporting || isRecording}>
                {isExporting ? 'Rendering...' : 'Export Audio (Studio)'}
              </button>
              <span className="export-dropdown-hint">High-quality server render</span>
            </div>
          )}

          {/* Frontend Mix Recording */}
          {onTriggerPlayback && (
            <div className="export-dropdown-option">
              <button
                onClick={handleRecordFrontendMix}
                disabled={isExporting || isRecording}
              >
                {isRecording ? 'Recording...' : 'Record Frontend Mix'}
              </button>
              <span className="export-dropdown-hint">Records live playback as WebM</span>
            </div>
          )}

          {/* Progress bar */}
          {isExporting && (
            <div className="export-dropdown-progress-container">
              <div
                className="export-dropdown-progress-bar"
                style={{ width: `${progress}%` }}
              />
              <span className="export-dropdown-progress-text">{progress}%</span>
            </div>
          )}

          {/* Recording indicator */}
          {isRecording && (
            <div className="export-dropdown-recording-indicator">
              Recording playback...
            </div>
          )}

          {/* Audio preview */}
          {audioPreviewUrl && (
            <AudioPreview
              src={audioPreviewUrl}
              format={previewSource === 'frontend' ? 'webm' : audioFormat}
              onDownload={() => {
                const safeTitle = (composition.title || 'composition').replace(/[^a-z0-9]/gi, '_');
                const filename = previewSource === 'frontend'
                  ? `${safeTitle}_frontend_mix.webm`
                  : `${safeTitle}.${audioFormat}`;
                downloadPreviewedAudio(filename);
              }}
            />
          )}

          {/* Error message */}
          {error && <div className="export-dropdown-error">{error}</div>}
        </div>
      )}

      {/* Stem Export Modal */}
      <StemExportModal
        composition={composition}
        isOpen={showStemExport}
        onClose={() => setShowStemExport(false)}
      />
    </div>
  );
}

export default ExportDropdown;
