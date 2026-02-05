import { useState, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import { PitchDetector } from 'pitchy';
import { frequencyToPitch, getCentsDeviation, PitchBuffer } from 'creative-input';
import type { PitchDetectionResult } from 'creative-input';
import type { Pitch } from 'types';

/**
 * State of the pitch detection system.
 */
export type PitchDetectionState = 'idle' | 'requesting' | 'active' | 'error';

/**
 * A detected pitch event with timing.
 */
export interface DetectedPitchEvent {
  /** The detected pitch */
  pitch: Pitch;
  /** Timestamp when this pitch was detected (ms since recording start) */
  timestamp: number;
  /** Approximate duration of this pitch (ms) */
  duration: number;
  /** Average clarity/confidence of the detection */
  clarity: number;
}

/**
 * Options for pitch detection.
 */
export interface PitchDetectionOptions {
  /** Minimum clarity threshold for accepting a pitch (0-1, default 0.65 for humming) */
  clarityThreshold?: number;
  /** Minimum SNR in dB for accepting audio (default 10) */
  minSnrDb?: number;
  /** Size of pitch smoothing buffer (default 2 for faster response) */
  bufferSize?: number;
  /** Maximum semitone variance allowed for stable pitch (default 1.5 for humming) */
  semitoneThreshold?: number;
}

/**
 * Return type for the usePitchDetection hook.
 */
export interface UsePitchDetectionReturn {
  /** Current state of pitch detection */
  state: PitchDetectionState;
  /** Current pitch being detected (or null if none) */
  currentPitch: PitchDetectionResult | null;
  /** Array of recorded pitch events */
  recordedPitches: DetectedPitchEvent[];
  /** Whether currently recording */
  isRecording: boolean;
  /** Error message if state is 'error' */
  error: string | null;
  /** Start pitch detection (request microphone access) */
  start: () => Promise<void>;
  /** Stop pitch detection and release microphone */
  stop: () => void;
  /** Start recording pitch events */
  startRecording: () => void;
  /** Stop recording and return collected events */
  stopRecording: () => DetectedPitchEvent[];
  /** Clear recorded pitches */
  clearRecording: () => void;
  /** Retry after error (e.g., mic permission denied) */
  retry: () => void;
}

// Audio analysis constants optimized for humming detection
// Larger FFT provides better low-frequency resolution for vocal range (100-400 Hz)
const FFT_SIZE = 4096;

/**
 * Hook for real-time pitch detection using Web Audio API and pitchy.
 *
 * @param options - Configuration options
 * @returns Pitch detection state and controls
 */
export function usePitchDetection(
  options: PitchDetectionOptions = {}
): UsePitchDetectionReturn {
  const {
    // Humming-optimized defaults (from 09-RESEARCH.md):
    // - Lower clarity threshold (0.65 vs 0.8) because humming has lower clarity than instruments
    // - Smaller buffer (2 vs 3) for faster response to pitch changes
    // - Relaxed semitone threshold (1.5 vs 1.0) to accommodate natural vocal pitch variance
    clarityThreshold = 0.65,
    bufferSize = 2,
    semitoneThreshold = 1.5,
  } = options;

  // State
  const [state, setState] = useState<PitchDetectionState>('idle');
  const [currentPitch, setCurrentPitch] = useState<PitchDetectionResult | null>(null);
  const [recordedPitches, setRecordedPitches] = useState<DetectedPitchEvent[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs for audio objects (not in state to avoid re-renders)
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const detectorRef = useRef<PitchDetector<Float32Array> | null>(null);
  const pitchBufferRef = useRef<PitchBuffer>(new PitchBuffer(bufferSize));

  // Recording state refs
  const recordingStartTimeRef = useRef<number>(0);
  const currentPitchStartRef = useRef<{ pitch: Pitch; startTime: number; clarities: number[] } | null>(null);
  const recordedPitchesRef = useRef<DetectedPitchEvent[]>([]);

  /**
   * Analyze audio and detect pitch.
   */
  const analyzePitch = useCallback(() => {
    if (!analyserRef.current || !detectorRef.current) return;

    // Cancel any existing animation frame before starting new one (prevents queue buildup)
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    const analyser = analyserRef.current;
    const detector = detectorRef.current;
    const dataArray = new Float32Array(analyser.fftSize);

    const analyze = () => {
      if (state !== 'active') return;

      analyser.getFloatTimeDomainData(dataArray);

      // Detect pitch using pitchy
      const [frequency, clarity] = detector.findPitch(
        dataArray,
        audioContextRef.current?.sampleRate ?? 44100
      );

      // Add to buffer for smoothing
      pitchBufferRef.current.add(frequency, clarity);


      // Check clarity threshold
      if (clarity >= clarityThreshold) {
        // Get stable pitch from buffer with humming-optimized parameters
        // bufferSize determines how many samples to consider
        // semitoneThreshold allows for natural vocal pitch variance
        const stableFrequency = pitchBufferRef.current.getStablePitch(bufferSize, semitoneThreshold);

        if (stableFrequency !== null) {
          const pitch = frequencyToPitch(stableFrequency);
          const cents = getCentsDeviation(stableFrequency);

          const result: PitchDetectionResult = {
            pitch,
            frequency: stableFrequency,
            clarity,
            centsDeviation: cents,
          };

          setCurrentPitch(result);

          // Handle recording
          if (isRecording && pitch) {
            const now = performance.now();
            const elapsed = now - recordingStartTimeRef.current;

            // Check if this is a new pitch or continuation
            const currentNote = currentPitchStartRef.current;
            const isSamePitch = currentNote &&
              currentNote.pitch.step === pitch.step &&
              currentNote.pitch.octave === pitch.octave &&
              currentNote.pitch.alter === pitch.alter;

            if (isSamePitch) {
              // Same pitch - accumulate clarity
              currentNote.clarities.push(clarity);
            } else {
              // Different pitch - save previous and start new
              if (currentNote) {
                const avgClarity = currentNote.clarities.reduce((a, b) => a + b, 0) / currentNote.clarities.length;
                const event: DetectedPitchEvent = {
                  pitch: currentNote.pitch,
                  timestamp: currentNote.startTime,
                  duration: elapsed - currentNote.startTime,
                  clarity: avgClarity,
                };
                recordedPitchesRef.current.push(event);
                setRecordedPitches([...recordedPitchesRef.current]);
              }

              // Start tracking new pitch
              currentPitchStartRef.current = {
                pitch,
                startTime: elapsed,
                clarities: [clarity],
              };
            }
          }
        } else {
          setCurrentPitch(null);
        }
      } else {
        setCurrentPitch(null);

        // If recording and we had a pitch, finalize it
        if (isRecording && currentPitchStartRef.current) {
          const now = performance.now();
          const elapsed = now - recordingStartTimeRef.current;
          const currentNote = currentPitchStartRef.current;
          const avgClarity = currentNote.clarities.reduce((a, b) => a + b, 0) / currentNote.clarities.length;

          const event: DetectedPitchEvent = {
            pitch: currentNote.pitch,
            timestamp: currentNote.startTime,
            duration: elapsed - currentNote.startTime,
            clarity: avgClarity,
          };
          recordedPitchesRef.current.push(event);
          setRecordedPitches([...recordedPitchesRef.current]);
          currentPitchStartRef.current = null;
        }
      }

      // Continue analysis loop
      animationFrameRef.current = requestAnimationFrame(analyze);
    };

    analyze();
  }, [state, clarityThreshold, bufferSize, semitoneThreshold, isRecording]);

  /**
   * Start pitch detection (request microphone access).
   */
  const start = useCallback(async () => {
    if (state === 'active') return;

    setState('requesting');
    setError(null);

    try {
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      mediaStreamRef.current = stream;

      // Create audio context and nodes
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      // Resume audio context if suspended (required by browsers)
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0; // No smoothing for pitch detection
      analyserRef.current = analyser;

      // Connect microphone to analyser (keep reference to prevent GC)
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;


      // Create pitch detector
      detectorRef.current = PitchDetector.forFloat32Array(analyser.fftSize);

      // Reset pitch buffer
      pitchBufferRef.current = new PitchBuffer(bufferSize);

      setState('active');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to access microphone';
      setError(message);
      setState('error');
    }
  }, [state, bufferSize]);

  /**
   * Stop pitch detection and release resources.
   */
  const stop = useCallback(() => {
    // Cancel animation frame
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    // Stop media stream
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    // Close audio context (wrapped in try/catch to handle already-closed state)
    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close().catch(() => {
            // Ignore close errors (e.g., context already closing)
          });
        }
      } catch {
        // Already closed or closing, ignore
      }
      audioContextRef.current = null;
    }

    // Clear refs
    analyserRef.current = null;
    detectorRef.current = null;
    sourceRef.current = null;

    // Reset state
    setState('idle');
    setCurrentPitch(null);
    setIsRecording(false);
  }, []);

  /**
   * Start recording pitch events.
   */
  const startRecording = useCallback(() => {
    recordingStartTimeRef.current = performance.now();
    currentPitchStartRef.current = null;
    recordedPitchesRef.current = [];
    setRecordedPitches([]);
    setIsRecording(true);
  }, []);

  /**
   * Stop recording and return collected events.
   */
  const stopRecording = useCallback((): DetectedPitchEvent[] => {
    // Finalize any in-progress pitch
    if (currentPitchStartRef.current) {
      const now = performance.now();
      const elapsed = now - recordingStartTimeRef.current;
      const currentNote = currentPitchStartRef.current;
      const avgClarity = currentNote.clarities.reduce((a, b) => a + b, 0) / currentNote.clarities.length;

      const event: DetectedPitchEvent = {
        pitch: currentNote.pitch,
        timestamp: currentNote.startTime,
        duration: elapsed - currentNote.startTime,
        clarity: avgClarity,
      };
      recordedPitchesRef.current.push(event);
    }

    setIsRecording(false);
    currentPitchStartRef.current = null;

    const result = [...recordedPitchesRef.current];
    setRecordedPitches(result);
    return result;
  }, []);

  /**
   * Clear recorded pitches.
   */
  const clearRecording = useCallback(() => {
    recordedPitchesRef.current = [];
    setRecordedPitches([]);
    currentPitchStartRef.current = null;
  }, []);

  /**
   * Retry after error (e.g., mic permission denied).
   * Clears error state and resets to idle, allowing user to call start() again.
   */
  const retry = useCallback(() => {
    setError(null);
    setState('idle');
  }, []);

  // Start analysis loop when active
  // useLayoutEffect runs synchronously after DOM mutations, before paint,
  // ensuring the previous frame is cancelled before a new one is requested (prevents queue buildup)
  useLayoutEffect(() => {
    if (state === 'active') {
      analyzePitch();
    }

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [state, analyzePitch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    state,
    currentPitch,
    recordedPitches,
    isRecording,
    error,
    start,
    stop,
    startRecording,
    stopRecording,
    clearRecording,
    retry,
  };
}
