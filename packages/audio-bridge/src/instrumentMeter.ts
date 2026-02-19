/**
 * Instrument Loudness Measurement Tool
 *
 * Renders each instrument through an OfflineAudioContext and reports
 * peak/RMS levels in dBFS. Used to measure loudness differences across
 * all supported instruments before adding per-library gain compensation.
 *
 * Usage from browser console:
 *   __measureLevels()           // measure all instruments
 *   __measureLevels('piano')    // measure a single library group
 */

import { Soundfont, SplendidGrandPiano, Versilian, DrumMachine } from 'smplr';
import { R2_SOUNDFONT_URL, R2_PIANO_URL, STEM_SAMPLE_RATE } from './audioConfig';
import { SOUNDFONT_MAP } from './instrumentLoader';

/** VCSL instrument name mappings (duplicated to avoid shared loader state) */
const VCSL_MAP: Record<string, string> = {
  timpani: 'Membranophones/Struck Membranophones/Timpani 1 - Hit',
  xylophone: 'Idiophones/Struck Idiophones/Xylophone - Hard Mallets',
  glockenspiel: 'Idiophones/Struck Idiophones/Glockenspiel',
  vibraphone: 'Idiophones/Struck Idiophones/Vibraphone - Hard Mallets',
  marimba: 'Idiophones/Struck Idiophones/Marimba',
  'tubular-bells': 'Idiophones/Struck Idiophones/Tubular Bells 1',
  harp: 'Chordophones/Composite Chordophones/Concert Harp',
  'tenor-saxophone': 'Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato',
  recorder: 'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - Sustain',
  harpsichord: 'Chordophones/Zithers/Harpsichord, Italian',
  'pipe-organ': 'Aerophones/Edge-blown Aerophones/Pipe Organ - Loud',
};

/** Result for a single instrument measurement */
export interface InstrumentLevel {
  instrumentId: string;
  library: 'splendid-grand-piano' | 'vcsl' | 'gm' | 'drum-machine';
  peakAmplitude: number;
  rmsAmplitude: number;
  peakDbfs: number;
  rmsDbfs: number;
  error?: string;
}

/** Convert linear amplitude to dBFS */
function toDbfs(amplitude: number): number {
  if (amplitude <= 0) return -Infinity;
  return 20 * Math.log10(amplitude);
}

/** Analyze an AudioBuffer for peak and RMS amplitude */
function analyzeBuffer(buffer: AudioBuffer): { peak: number; rms: number } {
  let peak = 0;
  let sumSquares = 0;
  let totalSamples = 0;

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
      sumSquares += data[i] * data[i];
    }
    totalSamples += data.length;
  }

  const rms = Math.sqrt(sumSquares / totalSamples);
  return { peak, rms };
}

/** Create an OfflineAudioContext and return it cast for smplr compatibility */
function createOfflineCtx(durationSeconds: number): {
  offlineCtx: OfflineAudioContext;
  ctx: AudioContext;
} {
  const offlineCtx = new OfflineAudioContext(
    2,
    Math.ceil(STEM_SAMPLE_RATE * durationSeconds),
    STEM_SAMPLE_RATE,
  );
  // smplr only uses BaseAudioContext APIs, so this cast is safe at runtime
  const ctx = offlineCtx as unknown as AudioContext;
  return { offlineCtx, ctx };
}

const RENDER_DURATION = 3; // seconds
const NOTE_MIDI = 60; // middle C
const NOTE_VELOCITY = 80;
const NOTE_DURATION = 1; // seconds

/** Measure SplendidGrandPiano */
async function measurePiano(): Promise<InstrumentLevel> {
  const { offlineCtx, ctx } = createOfflineCtx(RENDER_DURATION);
  try {
    const piano = new SplendidGrandPiano(ctx, {
      baseUrl: R2_PIANO_URL,
      destination: offlineCtx.destination,
    });
    await piano.load;
    piano.start({ note: NOTE_MIDI, velocity: NOTE_VELOCITY, duration: NOTE_DURATION, time: 0 });
    const buffer = await offlineCtx.startRendering();
    const { peak, rms } = analyzeBuffer(buffer);
    return {
      instrumentId: 'piano',
      library: 'splendid-grand-piano',
      peakAmplitude: peak,
      rmsAmplitude: rms,
      peakDbfs: toDbfs(peak),
      rmsDbfs: toDbfs(rms),
    };
  } catch (e) {
    return {
      instrumentId: 'piano',
      library: 'splendid-grand-piano',
      peakAmplitude: 0,
      rmsAmplitude: 0,
      peakDbfs: -Infinity,
      rmsDbfs: -Infinity,
      error: String(e),
    };
  }
}

/** Measure a single VCSL instrument */
async function measureVcsl(instrumentId: string, vcslName: string): Promise<InstrumentLevel> {
  const { offlineCtx, ctx } = createOfflineCtx(RENDER_DURATION);
  try {
    const vcsl = new Versilian(ctx, {
      instrument: vcslName,
      destination: offlineCtx.destination,
    });
    await vcsl.load;
    vcsl.start({ note: NOTE_MIDI, velocity: NOTE_VELOCITY, duration: NOTE_DURATION, time: 0 });
    const buffer = await offlineCtx.startRendering();
    const { peak, rms } = analyzeBuffer(buffer);
    return {
      instrumentId,
      library: 'vcsl',
      peakAmplitude: peak,
      rmsAmplitude: rms,
      peakDbfs: toDbfs(peak),
      rmsDbfs: toDbfs(rms),
    };
  } catch (e) {
    return {
      instrumentId,
      library: 'vcsl',
      peakAmplitude: 0,
      rmsAmplitude: 0,
      peakDbfs: -Infinity,
      rmsDbfs: -Infinity,
      error: String(e),
    };
  }
}

/** Measure a single GM soundfont instrument */
async function measureGm(instrumentId: string, gmName: string): Promise<InstrumentLevel> {
  const { offlineCtx, ctx } = createOfflineCtx(RENDER_DURATION);
  try {
    const sf = new Soundfont(ctx, {
      instrument: gmName,
      instrumentUrl: `${R2_SOUNDFONT_URL}/${gmName}-ogg.js`,
      destination: offlineCtx.destination,
    });
    await sf.load;
    sf.start({ note: NOTE_MIDI, velocity: NOTE_VELOCITY, duration: NOTE_DURATION, time: 0 });
    const buffer = await offlineCtx.startRendering();
    const { peak, rms } = analyzeBuffer(buffer);
    return {
      instrumentId,
      library: 'gm',
      peakAmplitude: peak,
      rmsAmplitude: rms,
      peakDbfs: toDbfs(peak),
      rmsDbfs: toDbfs(rms),
    };
  } catch (e) {
    return {
      instrumentId,
      library: 'gm',
      peakAmplitude: 0,
      rmsAmplitude: 0,
      peakDbfs: -Infinity,
      rmsDbfs: -Infinity,
      error: String(e),
    };
  }
}

/** Measure DrumMachine (kick, no gain boost) */
async function measureDrumKit(): Promise<InstrumentLevel> {
  const { offlineCtx, ctx } = createOfflineCtx(RENDER_DURATION);
  try {
    // No gain boost — measure raw TR-808 level
    const dm = new DrumMachine(ctx, {
      instrument: 'TR-808',
      destination: offlineCtx.destination,
    });
    await dm.load;
    dm.start({ note: 'kick', velocity: NOTE_VELOCITY, duration: NOTE_DURATION, time: 0 });
    const buffer = await offlineCtx.startRendering();
    const { peak, rms } = analyzeBuffer(buffer);
    return {
      instrumentId: 'drum-kit',
      library: 'drum-machine',
      peakAmplitude: peak,
      rmsAmplitude: rms,
      peakDbfs: toDbfs(peak),
      rmsDbfs: toDbfs(rms),
    };
  } catch (e) {
    return {
      instrumentId: 'drum-kit',
      library: 'drum-machine',
      peakAmplitude: 0,
      rmsAmplitude: 0,
      peakDbfs: -Infinity,
      rmsDbfs: -Infinity,
      error: String(e),
    };
  }
}

/**
 * Measure loudness levels for all supported instruments.
 *
 * @param filter Optional library filter: 'piano', 'vcsl', 'gm', 'drum-kit', or undefined for all
 * @returns Array of InstrumentLevel results sorted by peak dBFS (loudest first)
 */
export async function measureInstrumentLevels(
  filter?: 'piano' | 'vcsl' | 'gm' | 'drum-kit',
): Promise<InstrumentLevel[]> {
  const results: InstrumentLevel[] = [];
  let completed = 0;

  // Count total instruments to measure
  let total = 0;
  if (!filter || filter === 'piano') total += 1;
  if (!filter || filter === 'drum-kit') total += 1;
  if (!filter || filter === 'vcsl') total += Object.keys(VCSL_MAP).length;
  if (!filter || filter === 'gm') total += Object.keys(SOUNDFONT_MAP).length - 1; // exclude 'default'

  const logProgress = (name: string) => {
    completed++;
    console.log(`[instrumentMeter] (${completed}/${total}) Measured: ${name}`);
  };

  // 1. SplendidGrandPiano
  if (!filter || filter === 'piano') {
    const result = await measurePiano();
    results.push(result);
    logProgress('piano (SplendidGrandPiano)');
  }

  // 2. DrumMachine
  if (!filter || filter === 'drum-kit') {
    const result = await measureDrumKit();
    results.push(result);
    logProgress('drum-kit (TR-808, raw)');
  }

  // 3. VCSL instruments
  if (!filter || filter === 'vcsl') {
    for (const [id, vcslName] of Object.entries(VCSL_MAP)) {
      const result = await measureVcsl(id, vcslName);
      results.push(result);
      logProgress(`${id} (VCSL)`);
    }
  }

  // 4. GM soundfont instruments
  if (!filter || filter === 'gm') {
    for (const [id, gmName] of Object.entries(SOUNDFONT_MAP)) {
      if (id === 'default') continue;
      const result = await measureGm(id, gmName);
      results.push(result);
      logProgress(`${id} (GM: ${gmName})`);
    }
  }

  // Sort by peak dBFS (loudest first)
  results.sort((a, b) => b.peakDbfs - a.peakDbfs);

  // Print formatted console table
  console.log('\n=== Instrument Loudness Report ===\n');
  console.table(
    results.map((r) => ({
      instrument: r.instrumentId,
      library: r.library,
      'peak dBFS': r.peakDbfs === -Infinity ? '-inf' : r.peakDbfs.toFixed(2),
      'RMS dBFS': r.rmsDbfs === -Infinity ? '-inf' : r.rmsDbfs.toFixed(2),
      'peak amp': r.peakAmplitude.toFixed(4),
      'RMS amp': r.rmsAmplitude.toFixed(4),
      error: r.error || '',
    })),
  );

  // Summary stats
  const valid = results.filter((r) => !r.error && r.peakAmplitude > 0);
  if (valid.length > 0) {
    const peaks = valid.map((r) => r.peakDbfs);
    const maxPeak = Math.max(...peaks);
    const minPeak = Math.min(...peaks);
    const loudest = valid.find((r) => r.peakDbfs === maxPeak)!;
    const quietest = valid.find((r) => r.peakDbfs === minPeak)!;
    console.log(`\nLoudest:  ${loudest.instrumentId} (${loudest.library}) at ${maxPeak.toFixed(2)} dBFS`);
    console.log(`Quietest: ${quietest.instrumentId} (${quietest.library}) at ${minPeak.toFixed(2)} dBFS`);
    console.log(`Range:    ${(maxPeak - minPeak).toFixed(2)} dB`);
    console.log(`Measured: ${valid.length} instruments, ${results.length - valid.length} errors`);
  }

  return results;
}

// Register convenience function on window for browser console use
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__measureLevels = measureInstrumentLevels;
}
