/**
 * Web implementation of note player using smplr SplendidGrandPiano.
 * Uses high-quality Steinway samples with 4 velocity layers.
 */

import type { Pitch, Duration, PedalEvent, VolumeEvent } from 'types';
import { SplendidGrandPiano } from 'smplr';

// Audio context and piano instrument
let audioContext: AudioContext | null = null;
let piano: SplendidGrandPiano | null = null;
let isInitialized = false;
let isLoading = false;

// Reverb and output nodes
let pianoOutput: GainNode | null = null;  // Piano connects here
let stereoPanner: StereoPannerNode | null = null;  // For stereo positioning
let reverbConvolver: ConvolverNode | null = null;
let dryGain: GainNode | null = null;
let wetGain: GainNode | null = null;
let masterOutput: GainNode | null = null;

// Default reverb settings
const REVERB_DECAY = 2.0;     // Reverb tail length in seconds
const REVERB_WET_MIX = 0.15;  // 15% wet signal (subtle room)

// Stereo positioning settings
// Piano: A0 (21) to C8 (108), middle is around E4 (64)
const PIANO_LOW = 21;   // A0
const PIANO_HIGH = 108; // C8
const PAN_RANGE = 0.15; // Subtle stereo: -0.15 (left) to +0.15 (right)

// Track currently playing notes for dynamic panning
const activeNotes: Map<number, { midi: number; endTime: number }> = new Map();
let noteIdCounter = 0;

/**
 * Calculate stereo pan position for a MIDI note.
 * Low notes pan left, high notes pan right.
 */
function midiToPan(midi: number): number {
  const normalized = (midi - PIANO_LOW) / (PIANO_HIGH - PIANO_LOW);
  return (normalized * 2 - 1) * PAN_RANGE; // -PAN_RANGE to +PAN_RANGE
}

/**
 * Update the stereo panner based on active notes.
 * Uses weighted average of currently playing notes.
 */
function updateStereoPan(): void {
  if (!stereoPanner || !audioContext) return;

  const now = audioContext.currentTime;
  let totalMidi = 0;
  let count = 0;

  // Calculate average of active notes
  activeNotes.forEach((note, id) => {
    if (note.endTime > now) {
      totalMidi += note.midi;
      count++;
    } else {
      // Clean up finished notes
      activeNotes.delete(id);
    }
  });

  if (count > 0) {
    const avgMidi = totalMidi / count;
    const targetPan = midiToPan(avgMidi);
    // Smooth transition to new pan position
    stereoPanner.pan.setTargetAtTime(targetPan, now, 0.05);
  }
}

/**
 * Track a note for stereo positioning.
 */
function trackNoteForPanning(midi: number, duration: number): void {
  if (!audioContext) return;

  const id = noteIdCounter++;
  const endTime = audioContext.currentTime + duration;
  activeNotes.set(id, { midi, endTime });
  updateStereoPan();

  // Schedule cleanup and pan update when note ends
  setTimeout(() => {
    activeNotes.delete(id);
    updateStereoPan();
  }, duration * 1000 + 50);
}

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
 * Generate a simple room reverb impulse response.
 * Creates an exponentially decaying noise buffer that simulates room acoustics.
 */
function createReverbImpulse(
  context: AudioContext,
  duration: number = 2.0,
  decay: number = 2.0
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const length = sampleRate * duration;
  const impulse = context.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      // Exponentially decaying white noise
      const envelope = Math.exp(-i / (sampleRate * decay / 3));
      channelData[i] = (Math.random() * 2 - 1) * envelope;
    }
  }

  return impulse;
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

    console.log('[audio-bridge] Setting up audio chain...');

    // Create piano output node (soundfont connects here)
    pianoOutput = audioContext.createGain();
    pianoOutput.gain.value = 1.0;

    // Create stereo panner for keyboard positioning
    stereoPanner = audioContext.createStereoPanner();
    stereoPanner.pan.value = 0; // Start centered

    // Create reverb convolver
    reverbConvolver = audioContext.createConvolver();
    reverbConvolver.buffer = createReverbImpulse(audioContext, REVERB_DECAY, REVERB_DECAY);

    // Create gain nodes for dry/wet mix
    dryGain = audioContext.createGain();
    wetGain = audioContext.createGain();
    masterOutput = audioContext.createGain();

    // Set initial mix levels
    dryGain.gain.value = 1 - REVERB_WET_MIX;
    wetGain.gain.value = REVERB_WET_MIX;
    masterOutput.gain.value = 1.0;

    // Wire up the audio chain:
    // pianoOutput -> panner -> dryGain -> masterOutput -> destination
    //                      \-> wetGain -> convolver -> masterOutput
    masterOutput.connect(audioContext.destination);
    dryGain.connect(masterOutput);
    reverbConvolver.connect(masterOutput);
    wetGain.connect(reverbConvolver);
    stereoPanner.connect(dryGain);
    stereoPanner.connect(wetGain);
    pianoOutput.connect(stereoPanner);

    console.log('[audio-bridge] Loading SplendidGrandPiano samples...');

    // Load Steinway piano samples (4 velocity layers)
    // Routed through our output chain for reverb and stereo positioning
    piano = new SplendidGrandPiano(audioContext, {
      destination: pianoOutput,
    });
    await piano.load;

    isInitialized = true;
    isLoading = false;
    console.log('[audio-bridge] SplendidGrandPiano loaded with reverb');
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
 * Set the reverb wet/dry mix.
 * @param wetAmount - 0.0 (no reverb) to 1.0 (full reverb), default 0.15
 */
export function setReverbMix(wetAmount: number): void {
  const clamped = Math.max(0, Math.min(1, wetAmount));
  if (dryGain) dryGain.gain.value = 1 - clamped;
  if (wetGain) wetGain.gain.value = clamped;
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

  // Play the note with SplendidGrandPiano
  // smplr uses velocity 0-127, convert from 0-1 range and clamp
  const clampedVelocity = Math.max(0, Math.min(127, Math.round(velocity * 127)));
  piano.start({
    note: midi,
    velocity: clampedVelocity,
    duration: durationSecs,
    time: audioContext.currentTime,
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
    piano.stop(); // smplr's stop() stops all playing notes
    console.log('[audio-bridge] Stopped all notes');
  }
}

// Lookahead scheduling constants
const LOOKAHEAD_TIME = 0.1;    // Schedule 100ms ahead
const SCHEDULE_INTERVAL = 25;  // Check every 25ms

// Playback state
let isPlaying = false;
let schedulerIntervalId: ReturnType<typeof setInterval> | null = null;
let highlightTimeoutIds: ReturnType<typeof setTimeout>[] = [];
let scheduledNoteHandles: Array<{ stop: () => void }> = [];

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

  // Stop the scheduler loop
  if (schedulerIntervalId !== null) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
  }

  // Clear UI highlight timeouts
  highlightTimeoutIds.forEach(id => clearTimeout(id));
  highlightTimeoutIds = [];

  // Stop all scheduled notes
  scheduledNoteHandles.forEach(handle => {
    try {
      handle.stop();
    } catch {
      // Ignore errors from already-finished notes
    }
  });
  scheduledNoteHandles = [];

  // Also stop any currently sounding notes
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
 * Check if soft pedal (una corda) is active at a given time.
 * When active, reduces note velocity/gain.
 */
function isSoftPedalActive(
  noteStartTime: number,
  pedalEvents: PedalEvent[] | undefined,
  tempo: number
): boolean {
  if (!pedalEvents) return false;

  const quarterNoteSecs = 60 / tempo;

  for (const event of pedalEvents) {
    if (event.pedalType !== 'soft') continue;

    const pedalStartSecs = event.startBeat * quarterNoteSecs;
    const pedalEndSecs = event.endBeat * quarterNoteSecs;

    if (noteStartTime >= pedalStartSecs && noteStartTime < pedalEndSecs) {
      return true;
    }
  }

  return false;
}

/**
 * Find sostenuto pedal release time for a note, if applicable.
 * Sostenuto only sustains notes that were already sounding when pedal was pressed.
 *
 * @param noteStartTime - When the note starts (seconds)
 * @param noteEndTime - When the note would naturally end (seconds)
 * @param pedalEvents - All pedal events
 * @param tempo - Current tempo in BPM
 * @returns Extended end time if sostenuto applies, null otherwise
 */
function findSostenutoPedalRelease(
  noteStartTime: number,
  noteEndTime: number,
  pedalEvents: PedalEvent[] | undefined,
  tempo: number
): number | null {
  if (!pedalEvents) return null;

  const quarterNoteSecs = 60 / tempo;

  for (const event of pedalEvents) {
    if (event.pedalType !== 'sostenuto') continue;

    const pedalStartSecs = event.startBeat * quarterNoteSecs;
    const pedalEndSecs = event.endBeat * quarterNoteSecs;

    // Sostenuto sustains notes that are ALREADY sounding when pedal is pressed
    // Note must have started before pedal AND still be sounding when pedal goes down
    if (noteStartTime < pedalStartSecs && noteEndTime > pedalStartSecs) {
      // This note was held when sostenuto was pressed - extend to pedal release
      return pedalEndSecs;
    }
  }

  return null;
}

/**
 * Get the effective volume level at a given time.
 * Combines CC7 (channel volume) and CC11 (expression) into a single multiplier.
 * Both default to 1.0 if no events are present.
 */
function getVolumeAtTime(
  noteStartTime: number,
  volumeEvents: VolumeEvent[] | undefined,
  tempo: number
): number {
  if (!volumeEvents || volumeEvents.length === 0) return 1.0;

  const quarterNoteSecs = 60 / tempo;

  // Find the most recent volume and expression values before this time
  let volume = 1.0;  // CC7 default
  let expression = 1.0;  // CC11 default

  for (const event of volumeEvents) {
    const eventTimeSecs = event.beat * quarterNoteSecs;

    // Only consider events before or at the note start time
    if (eventTimeSecs > noteStartTime) break;

    if (event.volumeType === 'volume') {
      volume = event.value;
    } else if (event.volumeType === 'expression') {
      expression = event.value;
    }
  }

  // Combine volume and expression (multiplicative)
  return volume * expression;
}

/**
 * Play a composition using lookahead scheduling for sample-accurate timing.
 *
 * Instead of scheduling all notes upfront with setTimeout (which has timing jitter),
 * we use a scheduler loop that runs every 25ms and schedules notes 100ms ahead
 * on the Web Audio timeline. This provides:
 * - Sample-accurate audio timing
 * - Resilience to background tab throttling
 * - Efficient memory usage for long compositions
 */
export async function playComposition(
  notes: ScheduledNote[],
  options: {
    tempo?: number;
    pedalEvents?: PedalEvent[];
    volumeEvents?: VolumeEvent[];
    onComplete?: () => void;
    onNoteStart?: (noteId: string | undefined, index: number) => void;
  } = {}
): Promise<void> {
  const { tempo = 120, pedalEvents, volumeEvents, onComplete, onNoteStart } = options;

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
  highlightTimeoutIds = [];
  scheduledNoteHandles = [];

  // Sort notes by start time
  const sortedNotes = [...notes].sort((a, b) => a.startTime - b.startTime);

  // Sort volume events by beat (required for getVolumeAtTime's early-exit optimization)
  const sortedVolumeEvents = volumeEvents
    ? [...volumeEvents].sort((a, b) => a.beat - b.beat)
    : undefined;

  if (sortedNotes.length === 0) {
    if (onComplete) onComplete();
    return;
  }

  // Calculate max end time for completion detection
  let maxEndTime = 0;
  sortedNotes.forEach(note => {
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

  // Record when playback started on the audio clock
  const playbackStartTime = audioContext.currentTime;
  let nextNoteIndex = 0;

  // Capture references for the scheduler closure
  const ctx = audioContext;
  const instrument = piano;

  /**
   * Scheduler function - runs every SCHEDULE_INTERVAL ms.
   * Schedules all notes within the lookahead window onto the Web Audio timeline.
   */
  function scheduler() {
    if (!isPlaying || !ctx || !instrument) return;

    const currentTime = ctx.currentTime;
    const elapsedTime = currentTime - playbackStartTime;
    const scheduleUntil = elapsedTime + LOOKAHEAD_TIME;

    // Schedule all notes that fall within the lookahead window
    while (
      isPlaying &&
      nextNoteIndex < sortedNotes.length &&
      sortedNotes[nextNoteIndex].startTime < scheduleUntil
    ) {
      const note = sortedNotes[nextNoteIndex];
      const noteIndex = nextNoteIndex;

      // Calculate when this note should play on the audio timeline
      const noteAudioTime = playbackStartTime + note.startTime;

      // Only schedule if the note hasn't already passed
      if (noteAudioTime > currentTime) {
        // Calculate base duration
        let durationSecs = note.durationSeconds ?? durationToSeconds(note.duration, tempo);
        const naturalEndTime = note.startTime + durationSecs;

        // Check sustain pedal (extends all notes while held)
        const sustainRelease = findSustainPedalRelease(note.startTime, pedalEvents, tempo);
        if (sustainRelease !== null) {
          const extendedDuration = sustainRelease - note.startTime;
          if (extendedDuration > durationSecs) {
            durationSecs = extendedDuration;
          }
        }

        // Check sostenuto pedal (extends notes that were held when pedal pressed)
        const sostenutoRelease = findSostenutoPedalRelease(
          note.startTime,
          naturalEndTime,
          pedalEvents,
          tempo
        );
        if (sostenutoRelease !== null) {
          const extendedDuration = sostenutoRelease - note.startTime;
          if (extendedDuration > durationSecs) {
            durationSecs = extendedDuration;
          }
        }

        const midi = pitchToMidi(note.pitch);
        let velocity = note.velocity !== undefined ? note.velocity / 127 : 0.7;

        // Apply soft pedal (una corda) - reduces gain by ~30%
        if (isSoftPedalActive(note.startTime, pedalEvents, tempo)) {
          velocity *= 0.7;
        }

        // Apply volume/expression (CC7, CC11)
        velocity *= getVolumeAtTime(note.startTime, sortedVolumeEvents, tempo);

        // Track note for stereo positioning
        trackNoteForPanning(midi, durationSecs);

        // Schedule note on Web Audio timeline (sample-accurate)
        // smplr uses velocity 0-127, we have 0-1 range at this point
        // Clamp to valid MIDI range after all modifiers applied
        const clampedVelocity = Math.max(0, Math.min(127, Math.round(velocity * 127)));
        const stopFn = instrument.start({
          note: midi,
          velocity: clampedVelocity,
          duration: durationSecs,
          time: noteAudioTime,
        });
        scheduledNoteHandles.push({ stop: stopFn });

        // Schedule UI highlight callback
        if (onNoteStart) {
          const delayMs = (noteAudioTime - currentTime) * 1000;
          const timeoutId = setTimeout(() => {
            if (isPlaying) {
              onNoteStart(note.id, noteIndex);
            }
          }, Math.max(0, delayMs));
          highlightTimeoutIds.push(timeoutId);
        }
      }

      nextNoteIndex++;
    }

    // Check if all notes have been scheduled and playback is complete
    if (isPlaying && nextNoteIndex >= sortedNotes.length) {
      // All notes scheduled - wait for playback to finish, then call onComplete
      const remainingTime = (playbackStartTime + maxEndTime) - ctx.currentTime;

      if (remainingTime <= 0) {
        // Playback finished
        stopScheduler();
        isPlaying = false;
        if (onComplete) onComplete();
      } else if (remainingTime < LOOKAHEAD_TIME) {
        // Almost done - schedule the completion callback
        stopScheduler();
        const completionTimeout = setTimeout(() => {
          // Check again in case stopPlayback was called
          if (isPlaying) {
            isPlaying = false;
            if (onComplete) onComplete();
          }
        }, remainingTime * 1000 + 50);
        highlightTimeoutIds.push(completionTimeout);
      }
    }
  }

  function stopScheduler() {
    if (schedulerIntervalId !== null) {
      clearInterval(schedulerIntervalId);
      schedulerIntervalId = null;
    }
  }

  // Start the scheduler loop
  scheduler(); // Run immediately once
  schedulerIntervalId = setInterval(scheduler, SCHEDULE_INTERVAL);
}
