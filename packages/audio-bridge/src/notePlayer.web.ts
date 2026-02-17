/**
 * Web implementation of note player using smplr.
 * Uses SplendidGrandPiano for piano (high-quality Steinway samples).
 * Uses Soundfont for other instruments.
 * No silent fallbacks - failures are thrown as errors.
 */

import type { Pitch, Duration, PedalEvent, VolumeEvent, ScheduledNote } from 'types';
import { pitchToMidi, pitchToString, durationToSeconds } from 'music-engine';
import roomIrUrl from '../assets/room-ir.wav?url';

// Re-export ScheduledNote for backward compatibility
export type { ScheduledNote };
import { SplendidGrandPiano, Soundfont } from 'smplr';
import { instrumentLoader, type LoadedInstrument } from './instrumentLoader';
import { soundEffectLoader } from './soundEffectLoader';
import { applyVelocityCurve, getVelocityCurve } from './velocityCurve';

/**
 * Available instrument types.
 */
export type InstrumentType = 'piano' | 'electric-piano' | 'organ' | 'strings' | 'synth';

/**
 * Soundfont instrument names for non-piano instruments.
 * Piano uses SplendidGrandPiano instead.
 */
const SOUNDFONT_NAMES: Record<Exclude<InstrumentType, 'piano'>, string> = {
  'electric-piano': 'electric_grand_piano',
  'organ': 'church_organ',
  'strings': 'string_ensemble_1',
  'synth': 'synth_brass_1',
};

/**
 * Common instrument interface.
 */
interface InstrumentPlayer {
  start: (options: { note: number; velocity: number; duration: number; time: number }) => () => void;
  stop: () => void;
}

// Audio context and instrument
let audioContext: AudioContext | null = null;
let currentInstrument: InstrumentPlayer | null = null;
let currentInstrumentType: InstrumentType = 'piano';
let isInitialized = false;
let isLoading = false;
let isLoadingInstrument = false;
let initPromise: Promise<void> | null = null;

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

// Metronome settings
let metronomeGain: GainNode | null = null;
const METRONOME_FREQUENCY_ACCENT = 1000; // Hz for accent beat (beat 1)
const METRONOME_FREQUENCY_NORMAL = 800;  // Hz for normal beats
const METRONOME_DURATION = 0.05;         // Click duration in seconds
const METRONOME_VOLUME = 0.3;            // Volume (0-1)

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
 * Load a real impulse response from the bundled WAV file.
 * Falls back to the synthetic IR on failure.
 */
async function loadReverbImpulse(context: AudioContext): Promise<AudioBuffer> {
  try {
    const response = await fetch(roomIrUrl);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await context.decodeAudioData(arrayBuffer);
    console.log('[audio-bridge] Real room IR loaded');
    return audioBuffer;
  } catch (error) {
    console.warn('[audio-bridge] Failed to load real IR, using synthetic fallback:', error);
    return createReverbImpulse(context);
  }
}

/**
 * Load a specific instrument type.
 * Uses SplendidGrandPiano for piano (high quality).
 * Uses Soundfont for other instruments.
 * Throws on failure - no silent fallbacks.
 */
async function loadInstrumentByType(type: InstrumentType): Promise<InstrumentPlayer> {
  if (!audioContext || !pianoOutput) {
    throw new Error('Audio context not initialized');
  }

  console.log(`[audio-bridge] Loading instrument: ${type}...`);

  if (type === 'piano') {
    // Use high-quality SplendidGrandPiano for piano
    const piano = new SplendidGrandPiano(audioContext, {
      destination: pianoOutput,
    });
    await piano.load;
    console.log('[audio-bridge] SplendidGrandPiano loaded');
    return piano as unknown as InstrumentPlayer;
  }

  // Use Soundfont for other instruments
  const instrumentName = SOUNDFONT_NAMES[type];
  if (!instrumentName) {
    throw new Error(`Unknown instrument type: "${type}". Available: piano, ${Object.keys(SOUNDFONT_NAMES).join(', ')}`);
  }

  console.log(`[audio-bridge] Loading Soundfont: ${instrumentName}...`);
  const soundfont = new Soundfont(audioContext, {
    instrument: instrumentName,
    destination: pianoOutput,
  });
  await soundfont.load;
  console.log(`[audio-bridge] Soundfont ${instrumentName} loaded`);
  return soundfont as unknown as InstrumentPlayer;
}

/**
 * Initialize the audio chain (AudioContext, gain nodes, routing).
 * Does NOT load any instruments — callers should use ensureDefaultInstrument()
 * for single-note playback or instrumentLoader.preloadForComposition() for
 * multi-track composition playback.
 */
export async function initAudio(): Promise<void> {
  if (isInitialized) return;
  // Return the pending promise if already loading (prevents infinite recursion)
  if (isLoading && initPromise) return initPromise;

  isLoading = true;

  initPromise = (async () => {
    try {
    // Create audio context (may need user interaction first)
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Resume if suspended (browsers require user interaction)
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    console.log('[audio-bridge] Setting up audio chain...');

    // Create instrument output node (all instruments connect here)
    pianoOutput = audioContext.createGain();
    pianoOutput.gain.value = 1.0;

    // Create stereo panner for keyboard positioning
    stereoPanner = audioContext.createStereoPanner();
    stereoPanner.pan.value = 0; // Start centered

    // Create reverb convolver (start with synthetic IR for immediate use)
    reverbConvolver = audioContext.createConvolver();
    reverbConvolver.buffer = createReverbImpulse(audioContext, REVERB_DECAY, REVERB_DECAY);

    // Asynchronously load real IR and swap when ready
    const convolver = reverbConvolver;
    const ctx = audioContext;
    loadReverbImpulse(ctx).then(realIR => {
      if (convolver && isInitialized) {
        convolver.buffer = realIR;
        console.log('[audio-bridge] Swapped to real room IR');
      }
    });

    // Create gain nodes for dry/wet mix
    dryGain = audioContext.createGain();
    wetGain = audioContext.createGain();
    masterOutput = audioContext.createGain();

    // Set initial mix levels
    dryGain.gain.value = 1 - REVERB_WET_MIX;
    wetGain.gain.value = REVERB_WET_MIX;
    masterOutput.gain.value = 1.0;

    // Create metronome gain node
    metronomeGain = audioContext.createGain();
    metronomeGain.gain.value = METRONOME_VOLUME;

    // Wire up the audio chain:
    // instrumentOutput -> panner -> dryGain -> masterOutput -> destination
    //                           \-> wetGain -> convolver -> masterOutput
    // metronomeGain -> masterOutput (no reverb on metronome)
    masterOutput.connect(audioContext.destination);
    dryGain.connect(masterOutput);
    reverbConvolver.connect(masterOutput);
    wetGain.connect(reverbConvolver);
    stereoPanner.connect(dryGain);
    stereoPanner.connect(wetGain);
    pianoOutput.connect(stereoPanner);
    metronomeGain.connect(masterOutput);

    // Configure instrumentLoader to use the same AudioContext and output chain
    // This ensures multi-track playback uses synchronized timing
    instrumentLoader.setAudioContext(audioContext);
    instrumentLoader.setDestination(pianoOutput);

    // Configure soundEffectLoader to use the same AudioContext
    soundEffectLoader.setAudioContext(audioContext);

    isInitialized = true;
    isLoading = false;
    console.log('[audio-bridge] Audio initialized');
  } catch (error) {
    isLoading = false;
    initPromise = null;
    console.error('[audio-bridge] Failed to initialize audio:', error);
    throw error;
  }
  })();

  return initPromise;
}

/**
 * Lazily load the default instrument (piano) for single-note playback.
 * No-op if already loaded. Concurrent calls share the same loading promise.
 */
let defaultInstrumentPromise: Promise<void> | null = null;
export function ensureDefaultInstrument(): Promise<void> {
  if (currentInstrument) return Promise.resolve();
  if (!audioContext || !pianoOutput) return Promise.resolve();

  if (!defaultInstrumentPromise) {
    defaultInstrumentPromise = (async () => {
      try {
        currentInstrument = await loadInstrumentByType(currentInstrumentType);
      } catch (err) {
        console.warn('[audio-bridge] Default instrument load failed:', err);
        defaultInstrumentPromise = null; // allow retry on failure
      }
    })();
  }
  return defaultInstrumentPromise;
}

/**
 * Set the current instrument.
 * Returns a promise that resolves when the instrument is loaded.
 */
export async function setInstrument(type: InstrumentType): Promise<void> {
  if (type === currentInstrumentType && currentInstrument) {
    return; // Already using this instrument
  }

  if (isLoadingInstrument) {
    console.warn('[audio-bridge] Already loading an instrument, please wait');
    return;
  }

  isLoadingInstrument = true;

  try {
    // Stop any currently playing notes
    stopAllNotes();

    currentInstrumentType = type;

    if (isInitialized && audioContext && pianoOutput) {
      // Load the new instrument
      currentInstrument = await loadInstrumentByType(type);
      console.log(`[audio-bridge] Switched to ${type}`);
    }
  } catch (error) {
    console.error(`[audio-bridge] Failed to load instrument ${type}:`, error);
    // Revert to piano on error
    if (type !== 'piano') {
      currentInstrumentType = 'piano';
      try {
        currentInstrument = await loadInstrumentByType('piano');
      } catch {
        // Ignore secondary error
      }
    }
    throw error;
  } finally {
    isLoadingInstrument = false;
  }
}

/**
 * Get the current instrument type.
 */
export function getCurrentInstrument(): InstrumentType {
  return 'piano';
}

/**
 * Check if audio is initialized.
 */
export function isAudioInitialized(): boolean {
  return isInitialized;
}

/**
 * Schedule a metronome click at a specific audio time.
 * @param audioTime - The exact time on the audio clock to play the click
 * @param isAccent - Whether this is an accent beat (beat 1) or normal beat
 */
function scheduleMetronomeClick(audioTime: number, isAccent: boolean): void {
  if (!audioContext || !metronomeGain) return;

  // Create oscillator for the click
  const oscillator = audioContext.createOscillator();
  const clickGain = audioContext.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.value = isAccent ? METRONOME_FREQUENCY_ACCENT : METRONOME_FREQUENCY_NORMAL;

  // Quick attack, quick decay for a clean click
  clickGain.gain.setValueAtTime(0, audioTime);
  clickGain.gain.linearRampToValueAtTime(isAccent ? 1.0 : 0.7, audioTime + 0.005);
  clickGain.gain.exponentialRampToValueAtTime(0.001, audioTime + METRONOME_DURATION);

  oscillator.connect(clickGain);
  clickGain.connect(metronomeGain);

  oscillator.start(audioTime);
  oscillator.stop(audioTime + METRONOME_DURATION + 0.01);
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

  if (!currentInstrument || !audioContext) {
    console.warn('[audio-bridge] Audio not initialized. Call initAudio() first.');
    return;
  }

  // Resume context if needed (for autoplay policy)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  const midi = pitchToMidi(pitch);
  const durationSecs = durationToSeconds(duration, tempo);
  const noteName = pitchToString(pitch);

  // Play the note with SplendidGrandPiano
  // smplr uses velocity 0-127, convert from 0-1 range and clamp
  // Apply velocity curve for more musical dynamics
  const rawVelocity = Math.max(0, Math.min(127, Math.round(velocity * 127)));
  const clampedVelocity = applyVelocityCurve(rawVelocity, getVelocityCurve());
  currentInstrument.start({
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
  if (currentInstrument) {
    currentInstrument.stop(); // smplr's stop() stops all playing notes
    console.log('[audio-bridge] Stopped all notes');
  }
}

// Lookahead scheduling constants
const LOOKAHEAD_TIME = 0.25;   // Schedule 250ms ahead (increased for dense MIDIs)
const SCHEDULE_INTERVAL = 15;  // Check every 15ms (more frequent for better timing)
const LATE_NOTE_TOLERANCE = 1.0; // Allow notes up to 1s in the past (Web Audio plays them immediately)

// Playback state
let isPlaying = false;
let isPaused = false;
let schedulerIntervalId: ReturnType<typeof setInterval> | null = null;
let highlightTimeoutIds: ReturnType<typeof setTimeout>[] = [];
let scheduledNoteHandles: Array<{ stop: () => void }> = [];

// Debug counters for notes scheduled/played and skipped
let notesPlayedCount = 0;
let notesSkippedCount = 0;

// Pause/resume state
let pausedAtTime = 0; // Elapsed time when paused (seconds)
let pausedNotes: ScheduledNote[] = [];
let pausedNextNoteIndex = 0; // Scheduler position when paused
let pausedOptions: {
  tempo: number;
  pedalEvents?: PedalEvent[];
  volumeEvents?: VolumeEvent[];
  onComplete?: () => void;
  onNoteStart?: (noteId: string | undefined, index: number) => void;
  onNoteEnd?: (noteId: string | undefined, index: number) => void;
  metronome?: boolean;
  timeSignature?: { numerator: number; denominator: number };
} | null = null;

// Current scheduler position (for pause tracking)
let currentNextNoteIndex = 0;

/**
 * Check if composition is currently playing.
 */
export function isPlaybackActive(): boolean {
  return isPlaying;
}

/**
 * Check if playback is paused.
 */
export function isPlaybackPaused(): boolean {
  return isPaused;
}

/**
 * Get current playback position in seconds (0 if not playing/paused).
 */
export function getPlaybackPosition(): number {
  if (isPaused) return pausedAtTime;
  if (!isPlaying || !audioContext || !playbackStartTimeRef) return 0;
  return audioContext.currentTime - playbackStartTimeRef;
}

/**
 * Get the count of notes that have been scheduled/played since playback started.
 * Resets to 0 when new playback begins.
 */
export function getNotesPlayedCount(): number {
  return notesPlayedCount;
}

/**
 * Get the count of notes that were skipped due to timing issues.
 * A non-zero value indicates scheduler lag or timing problems.
 */
export function getNotesSkippedCount(): number {
  return notesSkippedCount;
}

// Reference to playback start time for position tracking
let playbackStartTimeRef: number | null = null;

/**
 * Stop composition playback completely (resets to beginning).
 */
export function stopPlayback(): void {
  isPlaying = false;
  isPaused = false;
  pausedAtTime = 0;
  pausedNotes = [];
  pausedNextNoteIndex = 0;
  currentNextNoteIndex = 0;
  pausedOptions = null;
  playbackStartTimeRef = null;
  notesPlayedCount = 0;
  notesSkippedCount = 0;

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
 * Pause composition playback (can resume from this position).
 */
export function pausePlayback(): void {
  if (!isPlaying || isPaused) return;

  // Record pause position (both time and scheduler index)
  if (audioContext && playbackStartTimeRef !== null) {
    pausedAtTime = audioContext.currentTime - playbackStartTimeRef;
  }
  pausedNextNoteIndex = currentNextNoteIndex;

  isPaused = true;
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

  // Stop any currently sounding notes
  stopAllNotes();
  console.log('[audio-bridge] Playback paused at', pausedAtTime.toFixed(2), 'seconds');
}

/**
 * Resume playback from paused position.
 * Returns true if resumed, false if nothing to resume.
 */
export async function resumePlayback(): Promise<boolean> {
  if (!isPaused || !pausedNotes.length || !pausedOptions) {
    console.warn('[audio-bridge] Nothing to resume');
    return false;
  }

  isPaused = false;

  // Use the scheduler's actual position for accurate resume.
  // pausedNextNoteIndex tracks exactly which notes were already scheduled.
  // We go back 1 note to catch any note that was being scheduled when we paused.
  const resumeFromIndex = Math.max(0, pausedNextNoteIndex - 1);

  // Get notes from that index onwards
  const sortedNotes = [...pausedNotes].sort((a, b) => a.startTime - b.startTime);
  const remainingNotes = sortedNotes.slice(resumeFromIndex);

  if (remainingNotes.length === 0) {
    console.log('[audio-bridge] No notes remaining to resume');
    return false;
  }

  // Adjust start times so the first remaining note starts at time 0
  const firstNoteTime = remainingNotes[0].startTime;
  const adjustedNotes = remainingNotes.map(note => ({
    ...note,
    startTime: note.startTime - firstNoteTime,
  }));

  console.log('[audio-bridge] Resuming from note index', resumeFromIndex, 'with', adjustedNotes.length, 'remaining notes');

  // Update pausedNotes to the adjusted notes we're about to play
  // This is critical for subsequent pause/resume cycles to work correctly
  pausedNotes = adjustedNotes;

  // Play remaining notes
  await playComposition(adjustedNotes, {
    ...pausedOptions,
    _isResume: true, // Internal flag to prevent clearing pause state
  } as Parameters<typeof playComposition>[1]);

  return true;
}

/**
 * Options for playComposition.
 */
export interface PlayCompositionOptions {
  tempo?: number;
  pedalEvents?: PedalEvent[];
  volumeEvents?: VolumeEvent[];
  onComplete?: () => void;
  /** Called when a note starts playing */
  onNoteStart?: (noteId: string | undefined, index: number) => void;
  /** Called when a note finishes playing */
  onNoteEnd?: (noteId: string | undefined, index: number) => void;
  metronome?: boolean;
  timeSignature?: { numerator: number; denominator: number };
  /** Map of trackId → instrumentId for multi-track playback */
  trackInstruments?: Record<string, string>;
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
  options: PlayCompositionOptions & { _isResume?: boolean } = {}
): Promise<void> {
  const { tempo = 120, pedalEvents, volumeEvents, onComplete, onNoteStart, onNoteEnd, metronome = false, timeSignature = { numerator: 4, denominator: 4 }, trackInstruments, _isResume } = options;

  if (!audioContext) {
    console.warn('[audio-bridge] Audio not initialized. Call initAudio() first.');
    await initAudio();
  }

  if (!audioContext) {
    console.error('[audio-bridge] Failed to initialize audio for playback');
    return;
  }

  // Build instrument lookup map for multi-track playback
  const trackInstrumentMap = new Map<string, LoadedInstrument>();
  if (trackInstruments) {
    for (const [trackId, instrumentId] of Object.entries(trackInstruments)) {
      const loadedInstrument = instrumentLoader.getLoaded(instrumentId);
      if (loadedInstrument) {
        trackInstrumentMap.set(trackId, loadedInstrument);
      } else {
        // Try to load on demand (should already be preloaded)
        try {
          const instrument = await instrumentLoader.load(instrumentId);
          trackInstrumentMap.set(trackId, instrument);
        } catch (error) {
          console.warn(`[audio-bridge] Failed to load instrument ${instrumentId} for track ${trackId}:`, error);
        }
      }
    }
    console.log(`[audio-bridge] Multi-track mode: ${trackInstrumentMap.size} instruments loaded`);
  }

  // Resume context if needed
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  // Stop any current playback (but preserve pause state if resuming)
  if (!_isResume) {
    stopPlayback();
    // Store notes and options for potential resume
    pausedNotes = notes;
    pausedOptions = { tempo, pedalEvents, volumeEvents, onComplete, onNoteStart, onNoteEnd, metronome, timeSignature };
    // Reset debug counters for new playback
    notesPlayedCount = 0;
    notesSkippedCount = 0;
  }

  isPlaying = true;
  isPaused = false;
  highlightTimeoutIds = [];
  scheduledNoteHandles = [];

  // Sort notes by start time
  const sortedNotes = [...notes].sort((a, b) => a.startTime - b.startTime);

  // Debug: log note distribution and audio latency
  const debugLatency = (audioContext.baseLatency || 0) + (audioContext.outputLatency || 0);
  console.log(`[audio-bridge] Scheduling ${sortedNotes.length} notes, trackInstrumentMap has ${trackInstrumentMap.size} instruments`);
  console.log(`[audio-bridge] Audio latency: baseLatency=${(audioContext.baseLatency || 0).toFixed(3)}s, outputLatency=${(audioContext.outputLatency || 0).toFixed(3)}s, total=${debugLatency.toFixed(3)}s`);
  if (sortedNotes.length > 0) {
    const firstNotes = sortedNotes.slice(0, 10);
    console.log(`[audio-bridge] First 10 notes:`, firstNotes.map(n => ({
      time: n.startTime.toFixed(3),
      pitch: `${n.pitch.step}${n.pitch.octave}`,
      trackId: n.trackId?.slice(-8) // last 8 chars of trackId
    })));
  }

  // Sort volume events by beat (required for getVolumeAtTime's early-exit optimization)
  const sortedVolumeEvents = volumeEvents
    ? [...volumeEvents].sort((a, b) => a.beat - b.beat)
    : undefined;

  if (sortedNotes.length === 0) {
    if (onComplete) onComplete();
    return;
  }

  // Metronome timing
  const beatsPerMeasure = timeSignature.numerator;
  const beatDuration = 60 / tempo; // Duration of one beat in seconds
  let nextMetronomeBeat = 0; // Next beat number to schedule (0-indexed)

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
  // Add a small buffer (10ms) to ensure first notes aren't missed due to
  // timing race between setting playbackStartTime and first scheduler run
  const STARTUP_BUFFER = 0.01; // 10ms
  const playbackStartTime = audioContext.currentTime + STARTUP_BUFFER;
  playbackStartTimeRef = playbackStartTime; // Store for position tracking
  let nextNoteIndex = 0;
  currentNextNoteIndex = 0; // Reset module-level tracker

  // Capture references for the scheduler closure
  const ctx = audioContext;
  const instrument = currentInstrument; // May be null if default piano is still loading

  /**
   * Scheduler function - runs every SCHEDULE_INTERVAL ms.
   * Schedules all notes within the lookahead window onto the Web Audio timeline.
   */
  function scheduler() {
    if (!isPlaying || !ctx) return;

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

      // Schedule if the note is in the future OR only slightly in the past
      // Allow notes up to LATE_NOTE_TOLERANCE behind (scheduler can fall behind due to
      // main thread blocking, setInterval imprecision, or browser throttling)
      // Web Audio API handles slightly-past times by playing immediately
      if (noteAudioTime >= currentTime - LATE_NOTE_TOLERANCE) {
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
        // Apply velocity curve for more musical dynamics
        const rawVelocity = Math.max(0, Math.min(127, Math.round(velocity * 127)));
        const clampedVelocity = applyVelocityCurve(rawVelocity, getVelocityCurve());

        // Get the appropriate instrument for this note's track
        let noteInstrument: InstrumentPlayer | LoadedInstrument | null = instrument;
        if (note.trackId && trackInstrumentMap.size > 0) {
          const trackSpecificInstrument = trackInstrumentMap.get(note.trackId);
          if (trackSpecificInstrument) {
            noteInstrument = trackSpecificInstrument;
          } else {
            console.warn(`[audio-bridge] No instrument found for trackId ${note.trackId?.slice(-8)}, using default`);
          }
        }

        // Skip note if no instrument available (default still loading)
        if (!noteInstrument) {
          notesSkippedCount++;
          nextNoteIndex++;
          currentNextNoteIndex = nextNoteIndex;
          continue;
        }

        // Play using the appropriate instrument
        if ('play' in noteInstrument) {
          // LoadedInstrument interface (from instrumentLoader)
          noteInstrument.play({
            note: midi,
            velocity: clampedVelocity,
            duration: durationSecs,
            time: noteAudioTime,
          });
          // LoadedInstrument.play doesn't return a stop function
          scheduledNoteHandles.push({ stop: () => {} });
        } else {
          // InstrumentPlayer interface (from notePlayer)
          const stopFn = noteInstrument.start({
            note: midi,
            velocity: clampedVelocity,
            duration: durationSecs,
            time: noteAudioTime,
          });
          scheduledNoteHandles.push({ stop: stopFn });
        }

        // Increment debug counter for actually scheduled notes
        notesPlayedCount++;

        // Calculate audio output latency for UI sync
        // baseLatency: processing latency, outputLatency: speaker/DAC latency
        const audioLatency = (ctx.baseLatency || 0) + (ctx.outputLatency || 0);

        // Schedule UI highlight callback for note start
        // Use fresh currentTime for accurate delay calculation (time passes as we iterate)
        if (onNoteStart) {
          const nowForStart = ctx.currentTime;
          const delayMs = (noteAudioTime - nowForStart + audioLatency) * 1000;
          const timeoutId = setTimeout(() => {
            if (isPlaying) {
              onNoteStart(note.id, noteIndex);
            }
          }, Math.max(0, delayMs));
          highlightTimeoutIds.push(timeoutId);
        }

        // Schedule UI callback for note end
        if (onNoteEnd) {
          const nowForEnd = ctx.currentTime;
          const noteEndAudioTime = noteAudioTime + durationSecs;
          const endDelayMs = (noteEndAudioTime - nowForEnd + audioLatency) * 1000;
          const endTimeoutId = setTimeout(() => {
            if (isPlaying) {
              onNoteEnd(note.id, noteIndex);
            }
          }, Math.max(0, endDelayMs));
          highlightTimeoutIds.push(endTimeoutId);
        }
      } else {
        // Note was skipped because it already passed - track for debugging
        notesSkippedCount++;
        console.warn(`[audio-bridge] Skipped note ${noteIndex}: noteAudioTime=${noteAudioTime.toFixed(3)}, currentTime=${currentTime.toFixed(3)}, diff=${(noteAudioTime - currentTime).toFixed(3)}s`);
      }

      nextNoteIndex++;
      currentNextNoteIndex = nextNoteIndex; // Update module-level for pause tracking
    }

    // Schedule metronome clicks if enabled
    if (metronome) {
      // Schedule all beats within the lookahead window
      while (true) {
        const nextBeatTime = nextMetronomeBeat * beatDuration;
        if (nextBeatTime >= scheduleUntil || nextBeatTime > maxEndTime) break;

        const beatAudioTime = playbackStartTime + nextBeatTime;

        // Only schedule if the beat hasn't already passed
        if (beatAudioTime >= currentTime) {
          // Beat 1 of each measure gets accent (0, beatsPerMeasure, 2*beatsPerMeasure, etc.)
          const isAccent = (nextMetronomeBeat % beatsPerMeasure) === 0;
          scheduleMetronomeClick(beatAudioTime, isAccent);
        }

        nextMetronomeBeat++;
      }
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
