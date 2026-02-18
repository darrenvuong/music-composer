/**
 * Stem export utilities for rendering individual tracks as audio files.
 *
 * Uses OfflineAudioContext for client-side rendering with real instrument
 * samples from smplr (Soundfont, SplendidGrandPiano, Versilian).
 * Falls back to oscillator-based rendering if instrument loading fails.
 */

import audioBufferToWav from 'audiobuffer-to-wav';
import type { Composition, Track, ScheduledNote, Duration, Measure, Note, Chord, Tuplet } from 'types';
import { pitchToMidi, durationToSeconds } from 'music-engine';
import { Soundfont, SplendidGrandPiano } from 'smplr';
import { applyVelocityCurve, getVelocityCurve } from './velocityCurve';
import { STEM_SAMPLE_RATE, REVERB_WET_MIX, DEFAULT_VELOCITY } from './audioConfig';

export interface StemExportOptions {
  format: 'wav' | 'mp3';
  sampleRate?: number;
  onProgress?: (trackId: string, progress: number) => void;
}

export interface ExportedStem {
  trackId: string;
  trackName: string;
  blob: Blob;
  filename: string;
}

/**
 * Soundfont instrument name mappings for stem export.
 * Maps instrument IDs to General MIDI soundfont names.
 */
const EXPORT_SOUNDFONT_MAP: Record<string, string> = {
  piano: 'acoustic_grand_piano',
  'bright-piano': 'bright_acoustic_piano',
  'electric-grand-piano': 'electric_grand_piano',
  'electric-piano-1': 'electric_piano_1',
  'electric-piano-2': 'electric_piano_2',
  harpsichord: 'harpsichord',
  clavinet: 'clavinet',
  celesta: 'celesta',
  glockenspiel: 'glockenspiel',
  vibraphone: 'vibraphone',
  marimba: 'marimba',
  xylophone: 'xylophone',
  'tubular-bells': 'tubular_bells',
  dulcimer: 'dulcimer',
  'pipe-organ': 'church_organ',
  accordion: 'accordion',
  harmonica: 'harmonica',
  'acoustic-guitar-nylon': 'acoustic_guitar_nylon',
  'acoustic-guitar-steel': 'acoustic_guitar_steel',
  'electric-guitar-jazz': 'electric_guitar_jazz',
  'electric-guitar-clean': 'electric_guitar_clean',
  'acoustic-bass': 'acoustic_bass',
  'electric-bass': 'electric_bass_finger',
  violin: 'violin',
  viola: 'viola',
  cello: 'cello',
  contrabass: 'contrabass',
  'tremolo-strings': 'tremolo_strings',
  'pizzicato-strings': 'pizzicato_strings',
  harp: 'orchestral_harp',
  timpani: 'timpani',
  'string-ensemble-1': 'string_ensemble_1',
  'string-ensemble-2': 'string_ensemble_2',
  'choir-aahs': 'choir_aahs',
  'voice-oohs': 'voice_oohs',
  trumpet: 'trumpet',
  trombone: 'trombone',
  tuba: 'tuba',
  'french-horn': 'french_horn',
  'brass-section': 'brass_section',
  'soprano-sax': 'soprano_sax',
  'alto-saxophone': 'alto_sax',
  'tenor-saxophone': 'tenor_sax',
  'baritone-sax': 'baritone_sax',
  oboe: 'oboe',
  'english-horn': 'english_horn',
  bassoon: 'bassoon',
  clarinet: 'clarinet',
  piccolo: 'piccolo',
  flute: 'flute',
  recorder: 'recorder',
  'pan-flute': 'pan_flute',
  sitar: 'sitar',
  banjo: 'banjo',
  bagpipe: 'bagpipe',
  fiddle: 'fiddle',
  'steel-drums': 'steel_drums',
  default: 'acoustic_grand_piano',
};

/**
 * Resolve an instrument ID to a GM soundfont name for offline rendering.
 * Strips -gm suffix and falls back to acoustic_grand_piano.
 */
function resolveGmSoundfontName(instrumentId: string | undefined): string {
  if (!instrumentId) return 'acoustic_grand_piano';
  const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
  return EXPORT_SOUNDFONT_MAP[baseId] || 'acoustic_grand_piano';
}

/**
 * Generate a synthetic reverb impulse response for the offline context.
 * Same algorithm as notePlayer.web.ts createReverbImpulse.
 */
function createOfflineReverbImpulse(
  context: OfflineAudioContext,
  duration: number = 2.0,
  decay: number = 2.0
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const length = sampleRate * duration;
  const impulse = context.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const envelope = Math.exp(-i / (sampleRate * decay / 3));
      channelData[i] = (Math.random() * 2 - 1) * envelope;
    }
  }

  return impulse;
}

/**
 * Extract scheduled notes for a single track from a composition.
 */
function getTrackScheduledNotes(_composition: Composition, track: Track, tempo: number): ScheduledNote[] {
  const scheduledNotes: ScheduledNote[] = [];

  // Get all voices from track - supports both staves (new) and parts (legacy)
  interface VoiceData {
    measures: Measure[];
  }
  const voices: VoiceData[] = [];

  if (track.staves && track.staves.length > 0) {
    for (const stave of track.staves) {
      for (const voice of stave.voices) {
        voices.push(voice);
      }
    }
  } else if (track.parts) {
    for (const part of track.parts) {
      for (const voice of part.voices) {
        voices.push(voice);
      }
    }
  }

  for (const voice of voices) {
    let currentTime = 0;

    // Flatten all elements for processing (including tuplet contents)
    const allElements: Array<{
      element: Note | Chord | { type: 'rest'; duration: Duration };
      tupletRatio?: { actual: number; normal: number };
    }> = [];

    for (const measure of voice.measures) {
      for (const element of measure.elements) {
        if (element.type === 'tuplet') {
          const tuplet = element as Tuplet;
          for (const tupletEl of tuplet.elements) {
            if (tupletEl.type === 'note' || tupletEl.type === 'chord' || tupletEl.type === 'rest') {
              allElements.push({
                element: tupletEl as Note | Chord | { type: 'rest'; duration: Duration },
                tupletRatio: tuplet.ratio,
              });
            }
          }
        } else if (element.type === 'note' || element.type === 'chord' || element.type === 'rest') {
          allElements.push({ element: element as Note | Chord | { type: 'rest'; duration: Duration } });
        }
      }
    }

    for (const { element, tupletRatio } of allElements) {
      const getEffectiveDuration = (dur: Duration): number => {
        const baseDuration = durationToSeconds(dur, tempo);
        if (tupletRatio) {
          return baseDuration * (tupletRatio.normal / tupletRatio.actual);
        }
        return baseDuration;
      };

      const startTime = 'startBeat' in element && element.startBeat !== undefined
        ? (element.startBeat * 60) / tempo
        : currentTime;

      if (element.type === 'note') {
        const note = element as Note;

        if (note.tieEnd) {
          currentTime += getEffectiveDuration(note.duration);
          continue;
        }

        scheduledNotes.push({
          pitch: note.pitch,
          duration: note.duration,
          startTime,
          id: note.id,
          velocity: note.velocity ?? DEFAULT_VELOCITY,
          trackId: track.id,
        });
      } else if (element.type === 'chord') {
        const chord = element as Chord;
        for (const chordNote of chord.notes) {
          scheduledNotes.push({
            pitch: chordNote.pitch,
            duration: chord.duration,
            startTime,
            id: chord.id,
            velocity: chord.velocity ?? DEFAULT_VELOCITY,
            trackId: track.id,
          });
        }
      }

      if (!('startBeat' in element && element.startBeat !== undefined)) {
        currentTime += getEffectiveDuration(element.duration);
      }
    }
  }

  return scheduledNotes;
}

/**
 * Try to load a smplr instrument into the offline context.
 * smplr classes are typed as AudioContext but work with OfflineAudioContext at runtime
 * because they only use BaseAudioContext APIs (createGain, decodeAudioData, etc.).
 */
async function loadOfflineInstrument(
  offlineCtx: OfflineAudioContext,
  instrumentId: string | undefined,
  destination: AudioNode,
): Promise<{ start: (opts: { note: number; velocity: number; duration: number; time: number }) => void; stop: () => void } | null> {
  const gmName = resolveGmSoundfontName(instrumentId);

  // Cast OfflineAudioContext to AudioContext for smplr's type signature.
  // At runtime, smplr only uses BaseAudioContext APIs so this is safe.
  const ctx = offlineCtx as unknown as AudioContext;

  try {
    if (!instrumentId || instrumentId === 'piano') {
      // Use SplendidGrandPiano for piano
      const piano = new SplendidGrandPiano(ctx, { destination });
      await piano.load;
      return {
        start: (opts) => piano.start(opts),
        stop: () => piano.stop(),
      };
    }

    // Use Soundfont for other instruments
    const sf = new Soundfont(ctx, {
      instrument: gmName,
      destination,
    });
    await sf.load;
    return {
      start: (opts) => sf.start(opts),
      stop: () => sf.stop(),
    };
  } catch (error) {
    console.warn(`[stemExport] Failed to load instrument "${instrumentId}" (${gmName}) for offline rendering:`, error);
    return null;
  }
}

/**
 * Schedule notes with oscillator placeholders (fallback).
 */
function scheduleOscillatorNotes(
  offlineCtx: OfflineAudioContext,
  trackNotes: ScheduledNote[],
  tempo: number,
): void {
  for (const note of trackNotes) {
    const startTime = note.startTime;
    const noteLength = durationToSeconds(note.duration, tempo);

    const osc = offlineCtx.createOscillator();
    const gain = offlineCtx.createGain();
    osc.connect(gain);
    gain.connect(offlineCtx.destination);

    const midi = pitchToMidi(note.pitch);
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    osc.frequency.value = freq;
    osc.type = 'sine';

    const velocity = note.velocity || DEFAULT_VELOCITY;
    const volume = (velocity / 127) * 0.5;

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.setValueAtTime(volume, startTime + noteLength - 0.05);
    gain.gain.linearRampToValueAtTime(0, startTime + noteLength);

    osc.start(startTime);
    osc.stop(startTime + noteLength);
  }
}

// Reverb settings imported from ./audioConfig

/**
 * Render a single track to an audio buffer using OfflineAudioContext
 * with real instrument samples from smplr.
 */
async function renderTrackOffline(
  composition: Composition,
  track: Track,
  options: StemExportOptions
): Promise<AudioBuffer> {
  const sampleRate = options.sampleRate || STEM_SAMPLE_RATE;
  const tempo = composition.tempo || 120;

  const trackNotes = getTrackScheduledNotes(composition, track, tempo);

  if (trackNotes.length === 0) {
    const duration = 1;
    const ctx = new OfflineAudioContext(2, sampleRate * duration, sampleRate);
    return ctx.startRendering();
  }

  // Calculate duration from last note end
  const lastNoteEnd = trackNotes.reduce((latest, note) => {
    const noteEnd = note.startTime + durationToSeconds(note.duration, tempo);
    return noteEnd > latest ? noteEnd : latest;
  }, 0);
  const duration = lastNoteEnd + 2; // Extra tail for reverb + sample release

  const offlineCtx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);

  // Set up reverb chain: instrument -> dryGain -> master
  //                       instrument -> wetGain -> convolver -> master
  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = 1.0;
  masterGain.connect(offlineCtx.destination);

  const dryGain = offlineCtx.createGain();
  dryGain.gain.value = 1 - REVERB_WET_MIX;
  dryGain.connect(masterGain);

  const convolver = offlineCtx.createConvolver();
  convolver.buffer = createOfflineReverbImpulse(offlineCtx);
  convolver.connect(masterGain);

  const wetGain = offlineCtx.createGain();
  wetGain.gain.value = REVERB_WET_MIX;
  wetGain.connect(convolver);

  // instrumentOutput feeds both dry and wet paths
  const instrumentOutput = offlineCtx.createGain();
  instrumentOutput.gain.value = 1.0;
  instrumentOutput.connect(dryGain);
  instrumentOutput.connect(wetGain);

  // Try to load real instrument
  const instrument = await loadOfflineInstrument(offlineCtx, track.instrumentId, instrumentOutput);

  if (instrument) {
    // Schedule all notes with the real instrument
    const velocityCurve = getVelocityCurve();
    for (const note of trackNotes) {
      const midi = pitchToMidi(note.pitch);
      const noteLength = durationToSeconds(note.duration, tempo);
      const rawVelocity = Math.max(0, Math.min(127, note.velocity || DEFAULT_VELOCITY));
      const velocity = applyVelocityCurve(rawVelocity, velocityCurve);

      instrument.start({
        note: midi,
        velocity,
        duration: noteLength,
        time: note.startTime,
      });
    }

    console.log(`[stemExport] Scheduled ${trackNotes.length} notes with instrument "${track.instrumentId || 'piano'}"`);
  } else {
    // Fallback to oscillators (no reverb chain, direct to destination)
    console.warn(`[stemExport] Using oscillator fallback for track "${track.name}"`);
    scheduleOscillatorNotes(offlineCtx, trackNotes, tempo);
  }

  return offlineCtx.startRendering();
}

/**
 * Convert AudioBuffer to WAV blob.
 */
function bufferToWav(buffer: AudioBuffer): Blob {
  const wavData = audioBufferToWav(buffer);
  return new Blob([wavData], { type: 'audio/wav' });
}

/**
 * Convert AudioBuffer to MP3 blob.
 * Note: MP3 encoding in browser requires a library like lamejs.
 * For now, we'll use WAV and note that MP3 should use backend.
 */
async function bufferToMp3(buffer: AudioBuffer): Promise<Blob> {
  console.warn('Client-side MP3 encoding not implemented, using WAV');
  return bufferToWav(buffer);
}

/**
 * Export a single track as an audio stem.
 */
export async function exportStem(
  composition: Composition,
  track: Track,
  options: StemExportOptions
): Promise<ExportedStem> {
  options.onProgress?.(track.id, 0);

  const buffer = await renderTrackOffline(composition, track, options);
  options.onProgress?.(track.id, 50);

  const blob = options.format === 'mp3'
    ? await bufferToMp3(buffer)
    : bufferToWav(buffer);
  options.onProgress?.(track.id, 100);

  const extension = options.format === 'mp3' ? 'mp3' : 'wav';
  const safeName = track.name.replace(/[^a-z0-9]/gi, '_');
  const safeTitle = (composition.title || 'composition').replace(/[^a-z0-9]/gi, '_');
  const filename = `${safeTitle}_${safeName}.${extension}`;

  return {
    trackId: track.id,
    trackName: track.name,
    blob,
    filename,
  };
}

/**
 * Export all tracks as stems.
 */
export async function exportAllStems(
  composition: Composition,
  options: StemExportOptions
): Promise<ExportedStem[]> {
  const stems: ExportedStem[] = [];

  for (const track of composition.tracks) {
    const stem = await exportStem(composition, track, {
      ...options,
      onProgress: (trackId, progress) => {
        const trackIndex = composition.tracks.findIndex(t => t.id === trackId);
        const overallProgress = ((trackIndex + progress / 100) / composition.tracks.length) * 100;
        options.onProgress?.(trackId, overallProgress);
      },
    });
    stems.push(stem);
  }

  return stems;
}

/**
 * Create a ZIP file containing all stems.
 * Note: Requires JSZip library.
 */
export async function exportStemsAsZip(
  _composition: Composition,
  _options: StemExportOptions
): Promise<Blob> {
  throw new Error('ZIP export not implemented - use individual stem download');
}
