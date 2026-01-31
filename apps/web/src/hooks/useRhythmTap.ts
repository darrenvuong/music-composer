import { useState, useCallback, useRef } from 'react';
import { TapTracker, tapsToRhythm } from 'creative-input';
import type { Duration } from 'types';

export interface UseRhythmTapOptions {
  /** Initial BPM (default: 120) */
  initialBPM?: number;
  /** Auto-estimate BPM from taps (default: true) */
  autoEstimateBPM?: boolean;
  /** Minimum duration for quantization (optional) */
  minDuration?: Duration;
}

export interface UseRhythmTapReturn {
  /** Current BPM */
  bpm: number;
  /** Set BPM manually */
  setBPM: (bpm: number) => void;
  /** Number of recorded taps */
  tapCount: number;
  /** Recorded durations from taps */
  durations: Duration[];
  /** Record a tap at current time */
  recordTap: () => void;
  /** Clear all taps and durations */
  clear: () => void;
  /** Get the last tap timestamp (for visual feedback timing) */
  lastTapTime: number | null;
  /** Estimated BPM from taps (null if insufficient taps) */
  estimatedBPM: number | null;
  /** Use estimated BPM as the current BPM */
  useEstimatedBPM: () => void;
}

/**
 * Hook for rhythm tapping input.
 * Tracks tap timestamps and converts them to quantized note durations.
 */
export function useRhythmTap(options: UseRhythmTapOptions = {}): UseRhythmTapReturn {
  const {
    initialBPM = 120,
    autoEstimateBPM = true,
    minDuration,
  } = options;

  const [bpm, setBPMState] = useState(initialBPM);
  const [tapCount, setTapCount] = useState(0);
  const [durations, setDurations] = useState<Duration[]>([]);
  const [lastTapTime, setLastTapTime] = useState<number | null>(null);
  const [estimatedBPM, setEstimatedBPM] = useState<number | null>(null);

  // Use ref for TapTracker to persist across renders
  const trackerRef = useRef<TapTracker>(new TapTracker());

  // Record a tap
  const recordTap = useCallback(() => {
    const tracker = trackerRef.current;
    tracker.recordTap();

    const taps = tracker.getTaps();
    setTapCount(taps.length);
    setLastTapTime(taps[taps.length - 1] ?? null);

    // Estimate BPM from taps
    const estimated = tracker.estimateBPM();
    setEstimatedBPM(estimated);

    // Auto-update BPM if enabled and we have a valid estimate
    if (autoEstimateBPM && estimated !== null && taps.length >= 4) {
      setBPMState(Math.round(estimated));
    }

    // Convert taps to durations using current BPM
    const currentBPM = autoEstimateBPM && estimated !== null ? estimated : bpm;
    const newDurations = tapsToRhythm(taps, currentBPM, minDuration);
    setDurations(newDurations);
  }, [bpm, autoEstimateBPM, minDuration]);

  // Set BPM manually
  const setBPM = useCallback((newBPM: number) => {
    // Clamp to reasonable range
    const clampedBPM = Math.max(20, Math.min(300, newBPM));
    setBPMState(clampedBPM);

    // Recalculate durations with new BPM
    const taps = trackerRef.current.getTaps();
    if (taps.length >= 2) {
      const newDurations = tapsToRhythm(taps, clampedBPM, minDuration);
      setDurations(newDurations);
    }
  }, [minDuration]);

  // Use estimated BPM
  const useEstimatedBPM = useCallback(() => {
    if (estimatedBPM !== null) {
      setBPM(Math.round(estimatedBPM));
    }
  }, [estimatedBPM, setBPM]);

  // Clear all taps
  const clear = useCallback(() => {
    trackerRef.current.clear();
    setTapCount(0);
    setDurations([]);
    setLastTapTime(null);
    setEstimatedBPM(null);
  }, []);

  return {
    bpm,
    setBPM,
    tapCount,
    durations,
    recordTap,
    clear,
    lastTapTime,
    estimatedBPM,
    useEstimatedBPM,
  };
}
