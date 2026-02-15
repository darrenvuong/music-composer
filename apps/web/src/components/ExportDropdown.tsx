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
}

export function ExportDropdown({ composition, svgRef }: ExportDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showStemExport, setShowStemExport] = useState(false);
  const [audioFormat, setAudioFormat] = useState<'mp3' | 'wav'>('mp3');
  const [audioQuality, setAudioQuality] = useState<AudioQuality>('high');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    isExporting,
    progress,
    error,
    audioPreviewUrl,
    exportMidi,
    exportPdf,
    exportAudio,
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

  const handleAudioExport = () => {
    clearPreview();
    withLock(() => exportAudio(composition, audioFormat, audioQuality));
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
            <button onClick={handleMidiExport} disabled={isExporting}>
              Export MIDI
            </button>
          </div>

          {/* PDF Export */}
          <div className="export-dropdown-option">
            <button onClick={handlePdfExport} disabled={isExporting}>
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
              disabled={isExporting}
            >
              Export Stems
            </button>
          </div>

          <hr className="export-dropdown-divider" />

          {/* Audio Export */}
          <div className="export-dropdown-option export-dropdown-audio-section">
            <div className="export-dropdown-audio-controls">
              <select
                value={audioFormat}
                onChange={(e) => setAudioFormat(e.target.value as 'mp3' | 'wav')}
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV</option>
              </select>
              <select
                value={audioQuality}
                onChange={(e) => setAudioQuality(e.target.value as AudioQuality)}
              >
                <option value="standard">Standard (128k)</option>
                <option value="high">High (192k)</option>
                <option value="studio">Studio (320k)</option>
              </select>
            </div>
            <button onClick={handleAudioExport} disabled={isExporting}>
              {isExporting ? 'Rendering...' : 'Export Audio'}
            </button>
          </div>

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

          {/* Audio preview */}
          {audioPreviewUrl && (
            <AudioPreview
              src={audioPreviewUrl}
              format={audioFormat}
              onDownload={() => {
                const filename = `${composition.title || 'composition'}.${audioFormat}`;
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
