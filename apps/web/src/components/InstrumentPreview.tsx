import { useRef, useEffect, useCallback } from 'react';
import { instrumentLoader, initAudio, isAudioInitialized } from 'audio-bridge';
import type { LoadedInstrument } from 'audio-bridge';
import { getInstrument, parsePitchRange } from 'music-engine';
import { usePreviewPlayback } from '../hooks/usePreviewPlayback';

interface InstrumentPreviewProps {
  instrumentId: string;
  /** Callback when preview stops (for coordination between multiple previews) */
  onPreviewStart?: () => void;
  /** External stop signal - when true, stops any playing preview */
  shouldStop?: boolean;
}

/** Default preview note: Middle C (MIDI 60) */
const DEFAULT_PREVIEW_NOTE = 60;
/** Preview duration in seconds */
const PREVIEW_DURATION = 1;

/**
 * Get a preview MIDI note in the middle of the instrument's playable range.
 * Falls back to Middle C if instrument or range is unknown.
 */
function getPreviewNote(instrumentId: string): number {
  const def = getInstrument(instrumentId);
  if (!def) return DEFAULT_PREVIEW_NOTE;
  const range = parsePitchRange(def.writtenRange);
  if (!range) return DEFAULT_PREVIEW_NOTE;
  return Math.round((range.low + range.high) / 2);
}

/**
 * Preview button for an instrument.
 * Handles loading state, plays a sample note on click.
 * Stops previous preview when new one starts.
 */
export function InstrumentPreview({
  instrumentId,
  onPreviewStart,
  shouldStop
}: InstrumentPreviewProps) {
  const instrumentRef = useRef<LoadedInstrument | null>(null);
  const { isLoading, isPlaying, startPreview, stopPreview } = usePreviewPlayback();

  // Stop playback when shouldStop changes to true
  useEffect(() => {
    if (shouldStop && isPlaying) {
      stopPreview(() => instrumentRef.current?.stop());
    }
  }, [shouldStop, isPlaying, stopPreview]);

  // Cleanup instrument on unmount
  useEffect(() => {
    return () => {
      if (instrumentRef.current) {
        instrumentRef.current.stop();
      }
    };
  }, []);

  const handleClick = useCallback(async (e: React.MouseEvent) => {
    // Prevent click from bubbling to instrument selection
    e.stopPropagation();

    // If currently playing, stop it
    if (isPlaying) {
      stopPreview(() => instrumentRef.current?.stop());
      return;
    }

    // Notify parent that this preview is starting (so others can stop)
    onPreviewStart?.();

    await startPreview(
      async () => {
        // Ensure audio is initialized
        if (!isAudioInitialized()) {
          await initAudio();
        }
        // Load the instrument (returns cached if already loaded)
        const instrument = await instrumentLoader.load(instrumentId);
        instrumentRef.current = instrument;
      },
      () => {
        instrumentRef.current!.play({
          note: getPreviewNote(instrumentId),
          velocity: 80,
          duration: PREVIEW_DURATION,
        });
      },
      PREVIEW_DURATION * 1000,
    );
  }, [instrumentId, isPlaying, onPreviewStart, stopPreview, startPreview]);

  // Determine button state class
  const stateClass = isLoading
    ? 'preview-loading'
    : isPlaying
      ? 'preview-playing'
      : '';

  // Determine icon based on state
  const icon = isLoading
    ? '\u2022\u2022\u2022' // dots for loading
    : isPlaying
      ? '\u25A0' // square for stop
      : '\u25B6'; // triangle for play

  return (
    <button
      className={`instrument-preview-btn ${stateClass}`}
      onClick={handleClick}
      disabled={isLoading}
      title={isPlaying ? 'Stop preview' : 'Preview sound'}
      aria-label={isPlaying ? `Stop ${instrumentId} preview` : `Preview ${instrumentId} sound`}
    >
      <span className="preview-icon">{icon}</span>
    </button>
  );
}
