/**
 * Hook for exporting compositions to various formats (MIDI, PDF, Audio).
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { Composition } from 'types';
import { compositionToMidiBlob } from 'midi-exporter';
import { exportSheetMusicToPdf } from 'pdf-exporter';
import { initAudio, getMasterOutput, startRecording, exportMix, type RecordingSession } from 'audio-bridge';
import { downloadBlob, fetchWithProgress } from '../utils/download';
import { ApiError } from '../utils/apiClient';
import { logger } from '../utils/logger';

export type ExportFormat = 'midi' | 'pdf' | 'mp3' | 'wav';
export type AudioQuality = 'standard' | 'high' | 'studio';

export interface ExportState {
  isExporting: boolean;
  isRecording: boolean;
  progress: number; // 0-100
  error: string | null;
  audioPreviewUrl: string | null;
}

export interface UseExportReturn extends ExportState {
  exportMidi: (composition: Composition) => Promise<void>;
  exportPdf: (svgElement: SVGElement, composition: Composition) => Promise<void>;
  exportAudio: (composition: Composition, format: 'mp3' | 'wav', quality: AudioQuality) => Promise<void>;
  exportMixedAudio: (composition: Composition, format: 'mp3' | 'wav') => Promise<void>;
  startFrontendMixRecording: () => void;
  stopFrontendMixRecording: (composition: Composition) => Promise<void>;
  downloadPreviewedAudio: (filename: string) => void;
  clearPreview: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function getExportErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.userMessage : 'An unexpected error occurred.';
}

export function useExport(): UseExportReturn {
  const [state, setState] = useState<ExportState>({
    isExporting: false,
    isRecording: false,
    progress: 0,
    error: null,
    audioPreviewUrl: null,
  });

  // Track URL object for proper cleanup
  const previewUrlRef = useRef<string | null>(null);

  // Operation lock to prevent concurrent exports
  const isExportingRef = useRef(false);

  // AbortController for cancelling pending operations on unmount
  const abortControllerRef = useRef<AbortController | null>(null);

  // Active recording session
  const recordingRef = useRef<RecordingSession | null>(null);

  // Cleanup on unmount: abort pending operations and revoke URL
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      recordingRef.current?.abort();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  /**
   * Shared export wrapper handling lock, state transitions, and error reporting.
   */
  const executeExport = useCallback(async (name: string, fn: () => Promise<void>) => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    setState(s => ({ ...s, isExporting: true, progress: 0, error: null }));
    try {
      await fn();
    } catch (error) {
      // Don't log or setState for intentional abort cancellation
      if (error instanceof Error && error.name === 'AbortError') return;
      logger.error(`${name} failed`, error, { component: 'useExport', action: name });
      setState(s => ({ ...s, isExporting: false, isRecording: false, error: getExportErrorMessage(error) }));
    } finally {
      isExportingRef.current = false;
    }
  }, []);

  const exportMidi = useCallback(async (composition: Composition) => {
    await executeExport('exportMidi', async () => {
      const blob = compositionToMidiBlob(composition);
      const filename = `${composition.title || 'composition'}.mid`;
      downloadBlob(blob, filename);
      setState(s => ({ ...s, isExporting: false, progress: 100 }));
    });
  }, [executeExport]);

  const exportPdf = useCallback(async (svgElement: SVGElement, composition: Composition) => {
    await executeExport('exportPdf', async () => {
      const blob = await exportSheetMusicToPdf(svgElement, {
        title: composition.title,
        composer: composition.composer,
        tempo: composition.tempo,
      });
      const filename = `${composition.title || 'composition'}.pdf`;
      downloadBlob(blob, filename);
      setState(s => ({ ...s, isExporting: false, progress: 100 }));
    });
  }, [executeExport]);

  const exportAudio = useCallback(async (
    composition: Composition,
    format: 'mp3' | 'wav',
    quality: AudioQuality
  ) => {
    await executeExport('exportAudio', async () => {
      // Abort any previous pending request
      abortControllerRef.current?.abort();
      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;

      // Revoke old URL before creating new preview
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }

      setState(s => ({ ...s, audioPreviewUrl: null }));
      const blob = await fetchWithProgress(
        `${API_BASE}/api/export/audio`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ composition, format, quality }),
          signal,
        },
        (loaded, total) => {
          if (signal.aborted) return;
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
          setState(s => ({ ...s, progress: pct }));
        }
      );

      if (signal.aborted) return;

      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;
      setState(s => ({
        ...s,
        isExporting: false,
        progress: 100,
        audioPreviewUrl: previewUrl,
      }));
    });
  }, [executeExport]);

  /**
   * Render the full composition to a single mixed-down audio file in the
   * browser (no backend). Produces a preview for playback + download.
   */
  const exportMixedAudio = useCallback(async (
    composition: Composition,
    format: 'mp3' | 'wav'
  ) => {
    await executeExport('exportMixedAudio', async () => {
      // Revoke old URL before creating new preview
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }

      setState(s => ({ ...s, audioPreviewUrl: null }));
      const blob = await exportMix(composition, {
        format,
        onProgress: (pct) => setState(s => ({ ...s, progress: pct })),
      });

      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;
      setState(s => ({
        ...s,
        isExporting: false,
        progress: 100,
        audioPreviewUrl: previewUrl,
      }));
    });
  }, [executeExport]);

  /**
   * Start recording the frontend audio output.
   * Call this BEFORE triggering playback. After playback completes,
   * call stopFrontendMixRecording() to finalize.
   */
  const startFrontendMixRecording = useCallback(async () => {
    await initAudio();
    const master = getMasterOutput();
    if (!master) {
      setState(s => ({ ...s, error: 'Audio failed to initialize.' }));
      return;
    }

    // Abort any existing recording
    recordingRef.current?.abort();

    // Revoke old preview
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    recordingRef.current = startRecording(master);
    setState(s => ({ ...s, isRecording: true, audioPreviewUrl: null, error: null, progress: 0 }));
  }, []);

  /**
   * Stop recording and produce the preview.
   * Call this when playback completes (from onComplete callback).
   */
  const stopFrontendMixRecording = useCallback(async (composition: Composition) => {
    const session = recordingRef.current;
    if (!session) return;

    recordingRef.current = null;

    const blob = await session.stop();
    const previewUrl = URL.createObjectURL(blob);
    previewUrlRef.current = previewUrl;

    const safeTitle = (composition.title || 'composition').replace(/[^a-z0-9]/gi, '_');
    setState(s => ({
      ...s,
      isRecording: false,
      progress: 100,
      audioPreviewUrl: previewUrl,
    }));

    logger.info(`Frontend mix recorded: ${safeTitle}_frontend_mix.webm (${(blob.size / 1024).toFixed(0)} KB)`, {
      component: 'useExport',
    });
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
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    recordingRef.current?.abort();
    recordingRef.current = null;
    setState(s => ({ ...s, audioPreviewUrl: null, progress: 0, isRecording: false }));
  }, []);

  return {
    ...state,
    exportMidi,
    exportPdf,
    exportAudio,
    exportMixedAudio,
    startFrontendMixRecording,
    stopFrontendMixRecording,
    downloadPreviewedAudio,
    clearPreview,
  };
}
