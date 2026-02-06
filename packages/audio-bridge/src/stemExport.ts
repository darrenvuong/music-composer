/**
 * Stem export utilities for rendering individual tracks as audio files.
 *
 * Uses OfflineAudioContext for client-side rendering.
 *
 * NOTE (MVP Limitation): This implementation uses placeholder oscillators
 * for sound generation. Full instrument sample rendering requires smplr's
 * offline mode integration or backend processing. The timing and note
 * positions are accurate; only the sound source is simplified.
 */

import audioBufferToWav from 'audiobuffer-to-wav';
import type { Composition, Track, ScheduledNote, Duration, Pitch, Measure, MeasureElement, Note, Chord, NoteElement, Tuplet } from 'types';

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

const DEFAULT_SAMPLE_RATE = 44100;

/**
 * Convert Duration to seconds based on tempo.
 */
function durationToSeconds(duration: Duration, tempo: number): number {
  const quarterNoteSecs = 60 / tempo;
  const wholeNoteSecs = quarterNoteSecs * 4;
  return (duration.numerator / duration.denominator) * wholeNoteSecs;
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
 * Extract scheduled notes for a single track from a composition.
 * This is a simplified version that extracts notes with timing information.
 */
function getTrackScheduledNotes(composition: Composition, track: Track, tempo: number): ScheduledNote[] {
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
      // Calculate effective duration (apply tuplet ratio if present)
      const getEffectiveDuration = (dur: Duration): number => {
        const baseDuration = durationToSeconds(dur, tempo);
        if (tupletRatio) {
          return baseDuration * (tupletRatio.normal / tupletRatio.actual);
        }
        return baseDuration;
      };

      // Use startBeat if available, otherwise use sequential timing
      const startTime = 'startBeat' in element && element.startBeat !== undefined
        ? (element.startBeat * 60) / tempo
        : currentTime;

      if (element.type === 'note') {
        const note = element as Note;

        // Skip tieEnd notes - they don't produce a new attack
        if (note.tieEnd) {
          currentTime += getEffectiveDuration(note.duration);
          continue;
        }

        scheduledNotes.push({
          pitch: note.pitch,
          duration: note.duration,
          startTime,
          id: note.id,
          velocity: note.velocity ?? 80,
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
            velocity: chord.velocity ?? 80,
            trackId: track.id,
          });
        }
      }

      // Advance time for sequential mode
      if (!('startBeat' in element && element.startBeat !== undefined)) {
        currentTime += getEffectiveDuration(element.duration);
      }
    }
  }

  return scheduledNotes;
}

/**
 * Render a single track to an audio buffer using OfflineAudioContext.
 *
 * NOTE (MVP Limitation): This implementation uses placeholder oscillators
 * for sound generation. Full instrument sample rendering requires smplr's
 * offline mode integration or backend processing. The timing and note
 * positions are accurate; only the sound source is simplified.
 */
async function renderTrackOffline(
  composition: Composition,
  track: Track,
  options: StemExportOptions
): Promise<AudioBuffer> {
  const sampleRate = options.sampleRate || DEFAULT_SAMPLE_RATE;
  const tempo = composition.tempo || 120;

  // Get notes for just this track
  const trackNotes = getTrackScheduledNotes(composition, track, tempo);

  if (trackNotes.length === 0) {
    // Return silent buffer
    const duration = 1;
    const ctx = new OfflineAudioContext(2, sampleRate * duration, sampleRate);
    return ctx.startRendering();
  }

  // Calculate duration from last note end
  const lastNoteEnd = trackNotes.reduce((latest, note) => {
    const noteEnd = note.startTime + durationToSeconds(note.duration, tempo);
    return noteEnd > latest ? noteEnd : latest;
  }, 0);
  const duration = lastNoteEnd + 1; // Add 1 second tail for reverb/release

  // Create offline context
  const offlineCtx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);

  // MVP: Use oscillators as placeholder sound source
  // Full implementation would load instrument samples into OfflineAudioContext
  // or use smplr's offline rendering mode (if available)
  // or delegate to backend for high-quality stem rendering

  // Schedule all notes with oscillator placeholders
  for (const note of trackNotes) {
    const startTime = note.startTime;
    const noteLength = durationToSeconds(note.duration, tempo);

    // Create oscillator placeholder (sine wave at note frequency)
    const osc = offlineCtx.createOscillator();
    const gain = offlineCtx.createGain();
    osc.connect(gain);
    gain.connect(offlineCtx.destination);

    const midi = pitchToMidi(note.pitch);
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    osc.frequency.value = freq;
    osc.type = 'sine'; // MVP: simple sine wave

    // Apply velocity-based volume
    const velocity = note.velocity || 80;
    const volume = (velocity / 127) * 0.5;

    // Simple envelope for less harsh sound
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.setValueAtTime(volume, startTime + noteLength - 0.05);
    gain.gain.linearRampToValueAtTime(0, startTime + noteLength);

    osc.start(startTime);
    osc.stop(startTime + noteLength);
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
  // For client-side MP3, we'd need lamejs or similar
  // For now, fall back to WAV with a note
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
  composition: Composition,
  options: StemExportOptions
): Promise<Blob> {
  // This would require JSZip
  // For now, return individual stems approach
  throw new Error('ZIP export not implemented - use individual stem download');
}
