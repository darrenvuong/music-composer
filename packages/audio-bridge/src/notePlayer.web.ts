/**
 * Web implementation of note player using soundfont-player.
 * Loads real piano samples from a CDN for authentic sound.
 */

import type { Pitch, Duration, PedalEvent } from 'types';
import * as Soundfont from 'soundfont-player';
import type { Player } from 'soundfont-player';

// Audio context and piano instrument
let audioContext: AudioContext | null = null;
let piano: Player | null = null;
let isInitialized = false;
let isLoading = false;

/**
 * Convert Pitch to MIDI note number.
 */
function pitchToMidi(pitch: Pitch): number {
  const noteOffsets: Record<string, number> = {
    'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
  };

  const offset = noteOffsets[pitch.step] ?? 0;
  const alter = pitch.alter ?? 0;

  // MIDI note = 12 * (octave + 1) + semitone offset
  return 12 * (pitch.octave + 1) + offset + alter;
}

/**
 * Convert Pitch to note string for soundfont (e.g., "C4", "F#5").
 */
function pitchToNoteName(pitch: Pitch): string {
  let note = pitch.step;
  if (pitch.alter === 1) note += '#';
  else if (pitch.alter === 2) note += '##';
  else if (pitch.alter === -1) note += 'b';
  else if (pitch.alter === -2) note += 'bb';
  return `${note}${pitch.octave}`;
}

/**
 * Convert Duration to seconds based on tempo.
 */
function durationToSeconds(duration: Duration, tempo: number = 120): number {
  const quarterNoteSecs = 60 / tempo;
  const wholeNoteSecs = quarterNoteSecs * 4;
  return (duration.numerator / duration.denominator) * wholeNoteSecs;
}

/**
 * Initialize audio and load piano soundfont.
 */
export async function initAudio(): Promise<void> {
  if (isInitialized || isLoading) return;
  isLoading = true;

  try {
    // Create audio context (may need user interaction first)
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Resume if suspended (browsers require user interaction)
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    console.log('[audio-bridge] Loading piano soundfont...');

    // Load acoustic grand piano from CDN
    piano = await Soundfont.instrument(audioContext, 'acoustic_grand_piano', {
      soundfont: 'MusyngKite',
    });

    isInitialized = true;
    isLoading = false;
    console.log('[audio-bridge] Piano soundfont loaded');
  } catch (error) {
    isLoading = false;
    console.error('[audio-bridge] Failed to initialize audio:', error);
    throw error;
  }
}

/**
 * Check if audio is initialized.
 */
export function isAudioInitialized(): boolean {
  return isInitialized;
}

/**
 * Play a single note using piano soundfont.
 */
export function playNote(
  pitch: Pitch,
  duration: Duration,
  options: { tempo?: number; velocity?: number } = {}
): void {
  const { tempo = 120, velocity = 0.7 } = options;

  if (!piano || !audioContext) {
    console.warn('[audio-bridge] Audio not initialized. Call initAudio() first.');
    initAudio().then(() => playNote(pitch, duration, options));
    return;
  }

  // Resume context if needed (for autoplay policy)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  const midi = pitchToMidi(pitch);
  const durationSecs = durationToSeconds(duration, tempo);
  const noteName = pitchToNoteName(pitch);

  // Play the note with piano soundfont
  piano.play(midi.toString(), audioContext.currentTime, {
    gain: velocity,
    duration: durationSecs,
  });

  console.log(`[audio-bridge] Playing: ${noteName} (MIDI ${midi}) for ${durationSecs.toFixed(2)}s`);
}

/**
 * Play multiple notes simultaneously.
 */
export function playChord(
  pitches: Pitch[],
  duration: Duration,
  options: { tempo?: number } = {}
): void {
  pitches.forEach(pitch => playNote(pitch, duration, options));
}

/**
 * Stop all currently playing notes.
 */
export function stopAllNotes(): void {
  if (piano) {
    piano.stop();
    console.log('[audio-bridge] Stopped all notes');
  }
}

// Playback state
let isPlaying = false;
let playbackTimeoutIds: NodeJS.Timeout[] = [];

/**
 * Check if composition is currently playing.
 */
export function isPlaybackActive(): boolean {
  return isPlaying;
}

/**
 * Stop composition playback.
 */
export function stopPlayback(): void {
  isPlaying = false;
  playbackTimeoutIds.forEach(id => clearTimeout(id));
  playbackTimeoutIds = [];
  stopAllNotes();
  console.log('[audio-bridge] Playback stopped');
}

/**
 * Play a sequence of notes with timing.
 * Each note has a pitch, duration, and start time offset.
 */
export interface ScheduledNote {
  pitch: Pitch;
  duration: Duration;
  startTime: number; // in seconds from beginning
  id?: string; // optional element ID for tracking
  velocity?: number; // MIDI velocity 0-127
  /** Optional precise duration in seconds (overrides Duration-based calculation) */
  durationSeconds?: number;
}

/**
 * Find sustain pedal event covering a given time, returning the release time.
 * Returns null if no sustain pedal is active at that time.
 */
function findSustainPedalRelease(
  noteStartTime: number,
  pedalEvents: PedalEvent[] | undefined,
  tempo: number
): number | null {
  if (!pedalEvents) return null;

  const quarterNoteSecs = 60 / tempo;

  for (const event of pedalEvents) {
    if (event.pedalType !== 'sustain') continue;

    const pedalStartSecs = event.startBeat * quarterNoteSecs;
    const pedalEndSecs = event.endBeat * quarterNoteSecs;

    if (noteStartTime >= pedalStartSecs && noteStartTime < pedalEndSecs) {
      return pedalEndSecs;
    }
  }

  return null;
}

/**
 * Play a composition (sequence of notes with timing).
 */
export async function playComposition(
  notes: ScheduledNote[],
  options: {
    tempo?: number;
    pedalEvents?: PedalEvent[];
    onComplete?: () => void;
    onNoteStart?: (noteId: string | undefined, index: number) => void;
  } = {}
): Promise<void> {
  const { tempo = 120, pedalEvents, onComplete, onNoteStart } = options;

  if (!piano || !audioContext) {
    console.warn('[audio-bridge] Audio not initialized. Call initAudio() first.');
    await initAudio();
  }

  if (!piano || !audioContext) {
    console.error('[audio-bridge] Failed to initialize audio for playback');
    return;
  }

  // Resume context if needed
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  // Stop any current playback
  stopPlayback();

  isPlaying = true;
  playbackTimeoutIds = [];

  // Sort notes by start time
  const sortedNotes = [...notes].sort((a, b) => a.startTime - b.startTime);

  // Calculate max end time
  let maxEndTime = 0;
  sortedNotes.forEach(note => {
    // Use precise durationSeconds if available, otherwise calculate from Duration
    let durationSecs = note.durationSeconds ?? durationToSeconds(note.duration, tempo);
    const pedalRelease = findSustainPedalRelease(note.startTime, pedalEvents, tempo);
    if (pedalRelease !== null) {
      const extendedDuration = pedalRelease - note.startTime;
      if (extendedDuration > durationSecs) {
        durationSecs = extendedDuration;
      }
    }
    const endTime = note.startTime + durationSecs;
    if (endTime > maxEndTime) maxEndTime = endTime;
  });

  // Schedule each note with setTimeout
  sortedNotes.forEach((note, index) => {
    const timeoutId = setTimeout(() => {
      if (!isPlaying || !piano || !audioContext) return;

      // Use precise durationSeconds if available, otherwise calculate from Duration
      let durationSecs = note.durationSeconds ?? durationToSeconds(note.duration, tempo);
      const midi = pitchToMidi(note.pitch);

      // Extend duration if sustain pedal is active
      const pedalRelease = findSustainPedalRelease(note.startTime, pedalEvents, tempo);
      if (pedalRelease !== null) {
        const extendedDuration = pedalRelease - note.startTime;
        if (extendedDuration > durationSecs) {
          durationSecs = extendedDuration;
        }
      }

      const velocity = note.velocity !== undefined ? note.velocity / 127 : 0.7;

      // Play at current audio time
      piano.play(midi.toString(), audioContext.currentTime, {
        gain: velocity,
        duration: durationSecs,
      });

      // Notify for highlighting
      if (onNoteStart) {
        onNoteStart(note.id, index);
      }

    }, note.startTime * 1000);

    playbackTimeoutIds.push(timeoutId);
  });

  // Schedule completion callback
  if (onComplete) {
    const completionId = setTimeout(() => {
      isPlaying = false;
      playbackTimeoutIds = [];
      onComplete();
    }, maxEndTime * 1000 + 100);

    playbackTimeoutIds.push(completionId);
  }
}
