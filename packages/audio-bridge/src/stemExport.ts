/**
 * Stem export utilities for rendering individual tracks as audio files.
 *
 * Uses OfflineAudioContext for client-side rendering with real instrument
 * samples from smplr (Soundfont, SplendidGrandPiano, Versilian).
 * Throws if instrument samples fail to load — never degrades to placeholder audio.
 */

import audioBufferToWav from 'audiobuffer-to-wav';
import type { Composition, Track, ScheduledNote, Duration, Measure, Note, Chord, Tuplet } from 'types';
import { DEFAULT_TEMPO } from 'types';
import { pitchToMidi, durationToSeconds } from 'music-engine';
import { Soundfont, SplendidGrandPiano } from 'smplr';
import { applyVelocityCurve, getVelocityCurve } from './velocityCurve';
import { getVolumeAtTime, isSoftPedalActive } from './expressionHelpers';
import { STEM_SAMPLE_RATE, STEM_REVERB_TAIL_SECONDS, STEM_MP3_KBPS, REVERB_DECAY, REVERB_WET_MIX, DEFAULT_VELOCITY, SOFT_PEDAL_GAIN, R2_PIANO_URL, R2_SOUNDFONT_URL, getInstrumentGain } from './audioConfig';
import { SOUNDFONT_MAP } from './instrumentLoader';
import { Mp3Encoder } from '@breezystack/lamejs';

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
 * Resolve an instrument ID to a GM soundfont name for offline rendering.
 * Strips -gm suffix and falls back to acoustic_grand_piano.
 */
function resolveGmSoundfontName(instrumentId: string | undefined): string {
  if (!instrumentId) return 'acoustic_grand_piano';
  const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
  return SOUNDFONT_MAP[baseId] || 'acoustic_grand_piano';
}

/**
 * Generate a synthetic reverb impulse response for the offline context.
 * Same algorithm as notePlayer.web.ts createReverbImpulse.
 */
function createOfflineReverbImpulse(
  context: OfflineAudioContext,
  duration: number = REVERB_DECAY,
  decay: number = REVERB_DECAY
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

  for (const stave of track.staves) {
    for (const voice of stave.voices) {
      voices.push(voice);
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
 * Load a smplr instrument into the offline context.
 * smplr classes are typed as AudioContext but work with OfflineAudioContext at runtime
 * because they only use BaseAudioContext APIs (createGain, decodeAudioData, etc.).
 *
 * Throws if the instrument samples fail to load — callers must surface the error
 * rather than rendering silent or placeholder audio.
 */
async function loadOfflineInstrument(
  offlineCtx: OfflineAudioContext,
  instrumentId: string | undefined,
  destination: AudioNode,
): Promise<{ start: (opts: { note: number; velocity: number; duration: number; time: number }) => void; stop: () => void }> {
  const gmName = resolveGmSoundfontName(instrumentId);

  // Cast OfflineAudioContext to AudioContext for smplr's type signature.
  // At runtime, smplr only uses BaseAudioContext APIs so this is safe.
  const ctx = offlineCtx as unknown as AudioContext;

  if (!instrumentId || instrumentId === 'piano') {
    // Apply gain normalization
    const gainNode = offlineCtx.createGain();
    gainNode.gain.value = getInstrumentGain('piano');
    gainNode.connect(destination);

    const piano = new SplendidGrandPiano(ctx, {
      baseUrl: R2_PIANO_URL,
      destination: gainNode,
      disableScheduler: true, // Required for OfflineAudioContext — bypasses setInterval queue
    });
    await piano.load;
    return {
      start: (opts) => piano.start(opts),
      stop: () => piano.stop(),
    };
  }

  // Apply gain normalization for GM instruments
  const baseId = instrumentId.endsWith('-gm') ? instrumentId.slice(0, -3) : instrumentId;
  const gainNode = offlineCtx.createGain();
  gainNode.gain.value = getInstrumentGain(baseId, 'gm');
  gainNode.connect(destination);

  const sf = new Soundfont(ctx, {
    instrument: gmName,
    instrumentUrl: `${R2_SOUNDFONT_URL}/${gmName}-ogg.js`,
    destination: gainNode,
    disableScheduler: true, // Required for OfflineAudioContext
  });
  await sf.load;
  return {
    start: (opts) => sf.start(opts),
    stop: () => sf.stop(),
  };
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
  const tempo = composition.tempo || DEFAULT_TEMPO;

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
  const duration = lastNoteEnd + STEM_REVERB_TAIL_SECONDS; // Extra tail for reverb + sample release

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

  // Load the real instrument (throws if samples fail to load)
  const instrument = await loadOfflineInstrument(offlineCtx, track.instrumentId, instrumentOutput);

  // Schedule all notes with the real instrument
  // Sort volume events for getVolumeAtTime's early-exit optimization
  const sortedVolumeEvents = composition.volumeEvents
    ? [...composition.volumeEvents].sort((a, b) => a.beat - b.beat)
    : undefined;
  const velocityCurve = getVelocityCurve();
  for (const note of trackNotes) {
    const midi = pitchToMidi(note.pitch);
    const noteLength = durationToSeconds(note.duration, tempo);
    let rawVelocity = note.velocity || DEFAULT_VELOCITY;

    // Apply soft pedal (una corda) - reduces velocity before curve
    if (isSoftPedalActive(note.startTime, composition.pedalEvents, tempo)) {
      rawVelocity = Math.round(rawVelocity * SOFT_PEDAL_GAIN);
    }

    // Apply volume/expression (CC7, CC11) - reduces velocity before curve
    const volumeMultiplier = getVolumeAtTime(note.startTime, sortedVolumeEvents, tempo);
    rawVelocity = Math.round(rawVelocity * volumeMultiplier);

    rawVelocity = Math.max(0, Math.min(127, rawVelocity));
    const velocity = applyVelocityCurve(rawVelocity, velocityCurve);

    instrument.start({
      note: midi,
      velocity,
      duration: noteLength,
      time: note.startTime,
    });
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
 * Convert AudioBuffer to MP3 blob using lamejs.
 */
function bufferToMp3(buffer: AudioBuffer, kbps: number = STEM_MP3_KBPS): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);

  // Convert Float32 samples to Int16
  const toInt16 = (float32: Float32Array): Int16Array => {
    const int16 = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return int16;
  };

  const left = toInt16(buffer.getChannelData(0));
  const right = numChannels > 1 ? toInt16(buffer.getChannelData(1)) : left;

  // Encode in chunks to avoid blocking
  const chunkSize = 1152;
  const mp3Parts: Uint8Array[] = [];
  for (let i = 0; i < left.length; i += chunkSize) {
    const leftChunk = left.subarray(i, i + chunkSize);
    const rightChunk = right.subarray(i, i + chunkSize);
    const mp3buf = encoder.encodeBuffer(leftChunk, rightChunk);
    if (mp3buf.length > 0) mp3Parts.push(mp3buf);
  }

  const end = encoder.flush();
  if (end.length > 0) mp3Parts.push(end);

  // lamejs returns plain ArrayBuffer-backed byte arrays at runtime; the cast
  // narrows away the TS 5.8 ArrayBufferLike default so they satisfy BlobPart.
  return new Blob(mp3Parts as BlobPart[], { type: 'audio/mp3' });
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
    ? bufferToMp3(buffer)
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

export interface MixExportOptions {
  format: 'wav' | 'mp3';
  sampleRate?: number;
  /** Overall progress 0-100 across rendering + encoding. */
  onProgress?: (progress: number) => void;
}

/**
 * Sum per-track buffers into a single stereo buffer.
 * Applies peak limiting only when the summed signal would clip (peak > 1),
 * preserving levels otherwise.
 */
function mixBuffers(buffers: AudioBuffer[], sampleRate: number): AudioBuffer {
  const numChannels = 2;
  const length = Math.max(1, ...buffers.map(b => b.length));
  const ctx = new OfflineAudioContext(numChannels, length, sampleRate);
  const out = ctx.createBuffer(numChannels, length, sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const outData = out.getChannelData(ch);
    for (const b of buffers) {
      // Mono tracks feed both output channels; stereo tracks map channel-for-channel.
      const srcCh = ch < b.numberOfChannels ? ch : b.numberOfChannels - 1;
      const src = b.getChannelData(srcCh);
      for (let i = 0; i < src.length; i++) {
        outData[i] += src[i];
      }
    }
  }

  let peak = 0;
  for (let ch = 0; ch < numChannels; ch++) {
    const d = out.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak > 1) {
    const gain = 1 / peak;
    for (let ch = 0; ch < numChannels; ch++) {
      const d = out.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        d[i] *= gain;
      }
    }
  }

  return out;
}

/**
 * Render the entire composition to a single mixed-down audio file, client-side.
 *
 * Each track is rendered offline with real instrument samples (reusing the
 * per-track renderer), then summed into one stereo buffer and encoded to
 * MP3 or WAV. No backend required.
 */
export async function exportMix(
  composition: Composition,
  options: MixExportOptions
): Promise<Blob> {
  const sampleRate = options.sampleRate || STEM_SAMPLE_RATE;
  const tracks = composition.tracks;
  options.onProgress?.(0);

  // Reserve 0-90% of progress for rendering, 90-100% for encoding.
  const buffers: AudioBuffer[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const buffer = await renderTrackOffline(composition, tracks[i], {
      format: options.format,
      sampleRate,
    });
    buffers.push(buffer);
    options.onProgress?.(Math.round(((i + 1) / tracks.length) * 90));
  }

  const mixed = mixBuffers(buffers, sampleRate);

  const blob = options.format === 'mp3' ? bufferToMp3(mixed) : bufferToWav(mixed);
  options.onProgress?.(100);

  return blob;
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

