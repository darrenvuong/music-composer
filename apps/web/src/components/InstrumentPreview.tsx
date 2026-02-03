import { useState, useRef, useEffect, useCallback } from 'react';
import { instrumentLoader, initAudio, isAudioInitialized } from 'audio-bridge';
import type { LoadedInstrument } from 'audio-bridge';

interface InstrumentPreviewProps {
  instrumentId: string;
  /** Callback when preview stops (for coordination between multiple previews) */
  onPreviewStart?: () => void;
  /** External stop signal - when true, stops any playing preview */
  shouldStop?: boolean;
}

/** Middle C (MIDI 60) for preview notes */
const PREVIEW_NOTE = 60;
/** Preview duration in seconds */
const PREVIEW_DURATION = 1;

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
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const instrumentRef = useRef<LoadedInstrument | null>(null);
  const playTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Stop playback when shouldStop changes to true
  useEffect(() => {
    if (shouldStop && isPlaying) {
      stopPreview();
    }
  }, [shouldStop, isPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playTimeoutRef.current) {
        clearTimeout(playTimeoutRef.current);
      }
      if (instrumentRef.current) {
        instrumentRef.current.stop();
      }
    };
  }, []);

  const stopPreview = useCallback(() => {
    if (playTimeoutRef.current) {
      clearTimeout(playTimeoutRef.current);
      playTimeoutRef.current = null;
    }
    if (instrumentRef.current) {
      instrumentRef.current.stop();
    }
    setIsPlaying(false);
  }, []);

  const handleClick = useCallback(async (e: React.MouseEvent) => {
    // Prevent click from bubbling to instrument selection
    e.stopPropagation();

    // If currently playing, stop it
    if (isPlaying) {
      stopPreview();
      return;
    }

    // Notify parent that this preview is starting (so others can stop)
    onPreviewStart?.();

    setIsLoading(true);

    try {
      // Ensure audio is initialized
      if (!isAudioInitialized()) {
        await initAudio();
      }

      // Load the instrument (returns cached if already loaded)
      const instrument = await instrumentLoader.load(instrumentId);
      instrumentRef.current = instrument;

      setIsLoading(false);
      setIsPlaying(true);

      // Play middle C for 1 second
      instrument.play({
        note: PREVIEW_NOTE,
        velocity: 80,
        duration: PREVIEW_DURATION,
      });

      // Set timeout to update playing state after duration
      playTimeoutRef.current = setTimeout(() => {
        setIsPlaying(false);
        playTimeoutRef.current = null;
      }, PREVIEW_DURATION * 1000);
    } catch (error) {
      console.error(`[InstrumentPreview] Failed to load ${instrumentId}:`, error);
      setIsLoading(false);
      setIsPlaying(false);
    }
  }, [instrumentId, isPlaying, onPreviewStart, stopPreview]);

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
