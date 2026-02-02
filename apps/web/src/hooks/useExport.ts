/**
 * Hook for exporting compositions to various formats (MIDI, PDF, Audio).
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { Composition } from 'types';
import { compositionToMidiBlob } from 'midi-exporter';
import { exportSheetMusicToPdf } from 'pdf-exporter';
import { downloadBlob, fetchWithProgress } from '../utils/download';
import { ApiError } from '../utils/apiClient';
import { logger } from '../utils/logger';

export type ExportFormat = 'midi' | 'pdf' | 'mp3' | 'wav';
export type AudioQuality = 'standard' | 'high' | 'studio';

export interface ExportState {
  isExporting: boolean;
  progress: number; // 0-100
  error: string | null;
  audioPreviewUrl: string | null;
}

export interface UseExportReturn extends ExportState {
  exportMidi: (composition: Composition) => Promise<void>;
  exportPdf: (svgElement: SVGElement, composition: Composition) => Promise<void>;
  exportAudio: (composition: Composition, format: 'mp3' | 'wav', quality: AudioQuality) => Promise<void>;
  downloadPreviewedAudio: (filename: string) => void;
  clearPreview: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export function useExport(): UseExportReturn {
  const [state, setState] = useState<ExportState>({
    isExporting: false,
    progress: 0,
    error: null,
    audioPreviewUrl: null,
  });

  // Track URL object for proper cleanup (Pattern 4 from BUGS.md)
  const previewUrlRef = useRef<string | null>(null);

  // Cleanup URL object on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const exportMidi = useCallback(async (composition: Composition) => {
    setState(s => ({ ...s, isExporting: true, progress: 0, error: null }));
    try {
      const blob = compositionToMidiBlob(composition);
      const filename = `${composition.title || 'composition'}.mid`;
      downloadBlob(blob, filename);
      setState(s => ({ ...s, isExporting: false, progress: 100 }));
    } catch (error) {
      logger.error('MIDI export failed', error, { component: 'useExport', action: 'exportMidi' });
      const message = error instanceof ApiError
        ? error.userMessage
        : 'An unexpected error occurred.';
      setState(s => ({ ...s, isExporting: false, error: message }));
    }
  }, []);

  const exportPdf = useCallback(async (svgElement: SVGElement, composition: Composition) => {
    setState(s => ({ ...s, isExporting: true, progress: 0, error: null }));
    try {
      const blob = await exportSheetMusicToPdf(svgElement, {
        title: composition.title,
        composer: composition.composer,
        tempo: composition.tempo,
      });
      const filename = `${composition.title || 'composition'}.pdf`;
      downloadBlob(blob, filename);
      setState(s => ({ ...s, isExporting: false, progress: 100 }));
    } catch (error) {
      logger.error('PDF export failed', error, { component: 'useExport', action: 'exportPdf' });
      const message = error instanceof ApiError
        ? error.userMessage
        : 'An unexpected error occurred.';
      setState(s => ({ ...s, isExporting: false, error: message }));
    }
  }, []);

  const exportAudio = useCallback(async (
    composition: Composition,
    format: 'mp3' | 'wav',
    quality: AudioQuality
  ) => {
    // Revoke old URL before creating new preview
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setState(s => ({ ...s, isExporting: true, progress: 0, error: null, audioPreviewUrl: null }));
    try {
      const blob = await fetchWithProgress(
        `${API_BASE}/api/export/audio`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ composition, format, quality }),
        },
        (loaded, total) => {
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
          setState(s => ({ ...s, progress: pct }));
        }
      );

      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;
      setState(s => ({
        ...s,
        isExporting: false,
        progress: 100,
        audioPreviewUrl: previewUrl,
      }));
    } catch (error) {
      logger.error('Audio export failed', error, { component: 'useExport', action: 'exportAudio', format, quality });
      const message = error instanceof ApiError
        ? error.userMessage
        : 'An unexpected error occurred.';
      setState(s => ({ ...s, isExporting: false, error: message }));
    }
  }, []);

  const downloadPreviewedAudio = useCallback((filename: string) => {
    if (state.audioPreviewUrl) {
      const a = document.createElement('a');
      a.href = state.audioPreviewUrl;
      a.download = filename;
      a.click();
    }
  }, [state.audioPreviewUrl]);

  const clearPreview = useCallback(() => {
    // Use ref for reliable URL revocation (fixes Bug #19 - stale URL reference)
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setState(s => ({ ...s, audioPreviewUrl: null, progress: 0 }));
  }, []);

  return {
    ...state,
    exportMidi,
    exportPdf,
    exportAudio,
    downloadPreviewedAudio,
    clearPreview,
  };
}
