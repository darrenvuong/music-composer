/**
 * Stem Export Modal
 *
 * Modal dialog for exporting individual track stems as audio files.
 * Allows selecting tracks, choosing format (WAV/MP3), and downloading.
 */

import { useState, useCallback, useEffect } from 'react';
import type { Composition } from 'types';
import { exportStem, type ExportedStem } from 'audio-bridge';
import './StemExportModal.css';

interface StemExportModalProps {
  composition: Composition;
  isOpen: boolean;
  onClose: () => void;
}

type ExportFormat = 'wav' | 'mp3';

interface TrackProgress {
  [trackId: string]: number;
}

export function StemExportModal({ composition, isOpen, onClose }: StemExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('wav');
  const [selectedTracks, setSelectedTracks] = useState<Set<string>>(
    new Set(composition.tracks.map(t => t.id))
  );
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<TrackProgress>({});
  const [exportedStems, setExportedStems] = useState<ExportedStem[]>([]);

  // Reset selection when composition changes
  useEffect(() => {
    setSelectedTracks(new Set(composition.tracks.map(t => t.id)));
  }, [composition.tracks]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setProgress({});
      setExportedStems([]);
    }
  }, [isOpen]);

  const handleTrackToggle = useCallback((trackId: string) => {
    setSelectedTracks(prev => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
      } else {
        next.add(trackId);
      }
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedTracks(new Set(composition.tracks.map(t => t.id)));
  }, [composition.tracks]);

  const handleSelectNone = useCallback(() => {
    setSelectedTracks(new Set());
  }, []);

  const handleExport = useCallback(async () => {
    if (selectedTracks.size === 0) return;

    setIsExporting(true);
    setProgress({});
    setExportedStems([]);

    try {
      const tracksToExport = composition.tracks.filter(t => selectedTracks.has(t.id));
      const stems: ExportedStem[] = [];

      for (const track of tracksToExport) {
        const stem = await exportStem(composition, track, {
          format,
          onProgress: (trackId, p) => {
            setProgress(prev => ({ ...prev, [trackId]: p }));
          },
        });
        stems.push(stem);
      }

      setExportedStems(stems);
    } catch (error) {
      console.error('Stem export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }, [composition, selectedTracks, format]);

  const handleDownload = useCallback((stem: ExportedStem) => {
    const url = URL.createObjectURL(stem.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = stem.filename;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleDownloadAll = useCallback(() => {
    exportedStems.forEach(stem => handleDownload(stem));
  }, [exportedStems, handleDownload]);

  if (!isOpen) return null;

  return (
    <div className="stem-export-overlay" onClick={onClose}>
      <div className="stem-export-modal" onClick={e => e.stopPropagation()}>
        <div className="stem-export-header">
          <h2>Export Stems</h2>
          <button className="stem-export-close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="stem-export-content">
          {/* MVP notice */}
          <div className="stem-export-notice">
            Note: Stems use simplified oscillator sounds for timing verification.
            Full instrument sounds will be available in a future update.
          </div>

          {/* Format selection */}
          <div className="stem-export-format-section">
            <label>Format:</label>
            <div className="stem-export-format-options">
              <label className={format === 'wav' ? 'selected' : ''}>
                <input
                  type="radio"
                  value="wav"
                  checked={format === 'wav'}
                  onChange={() => setFormat('wav')}
                />
                WAV (Lossless)
              </label>
              <label className={format === 'mp3' ? 'selected' : ''}>
                <input
                  type="radio"
                  value="mp3"
                  checked={format === 'mp3'}
                  onChange={() => setFormat('mp3')}
                />
                MP3 (Compressed)
              </label>
            </div>
          </div>

          {/* Track selection */}
          <div className="stem-export-tracks-section">
            <div className="stem-export-tracks-header">
              <span>Tracks</span>
              <div className="stem-export-select-buttons">
                <button onClick={handleSelectAll}>All</button>
                <button onClick={handleSelectNone}>None</button>
              </div>
            </div>
            <div className="stem-export-tracks-list">
              {composition.tracks.map(track => (
                <label key={track.id} className="stem-export-track-item">
                  <input
                    type="checkbox"
                    checked={selectedTracks.has(track.id)}
                    onChange={() => handleTrackToggle(track.id)}
                    disabled={isExporting}
                  />
                  <span className="stem-export-track-name">{track.name}</span>
                  {progress[track.id] !== undefined && (
                    <span className="stem-export-track-progress">
                      {Math.round(progress[track.id])}%
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>

          {/* Export button or results */}
          {exportedStems.length === 0 ? (
            <button
              className="stem-export-btn"
              onClick={handleExport}
              disabled={isExporting || selectedTracks.size === 0}
            >
              {isExporting ? 'Exporting...' : `Export ${selectedTracks.size} Track(s)`}
            </button>
          ) : (
            <div className="stem-export-results">
              <h3>Export Complete</h3>
              <div className="stem-export-stems-list">
                {exportedStems.map(stem => (
                  <div key={stem.trackId} className="stem-export-stem-item">
                    <span>{stem.filename}</span>
                    <button onClick={() => handleDownload(stem)}>Download</button>
                  </div>
                ))}
              </div>
              <button className="stem-export-download-all-btn" onClick={handleDownloadAll}>
                Download All
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StemExportModal;
