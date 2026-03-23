import { analyzeAudio, metricsToJson } from '../audioMetrics';
import { parseWav } from '../wavParser';

/**
 * Create a valid WAV file buffer from Float64Array samples.
 * Supports 16-bit PCM, 24-bit PCM, and 32-bit IEEE float formats.
 */
function createTestWav(
  samples: Float64Array,
  sampleRate: number = 44100,
  numChannels: number = 1,
  bitsPerSample: number = 16
): Buffer {
  const isFloat = bitsPerSample === 32;
  const audioFormat = isFloat ? 3 : 1; // 3 = IEEE float, 1 = PCM
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = samples.length * bytesPerSample;
  const headerSize = 44;
  const buffer = Buffer.alloc(headerSize + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size
  buffer.writeUInt16LE(audioFormat, 20); // AudioFormat
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Write samples
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const offset = headerSize + i * bytesPerSample;
    if (bitsPerSample === 16) {
      buffer.writeInt16LE(Math.round(clamped * 32767), offset);
    } else if (bitsPerSample === 24) {
      const intVal = Math.round(clamped * 8388607);
      buffer.writeUInt8(intVal & 0xFF, offset);
      buffer.writeUInt8((intVal >> 8) & 0xFF, offset + 1);
      // Sign-extend the high byte
      buffer.writeInt8((intVal >> 16), offset + 2);
    } else if (bitsPerSample === 32) {
      buffer.writeFloatLE(clamped, offset);
    }
  }

  return buffer;
}

/**
 * Generate a sine wave of given frequency, amplitude, and duration.
 */
function generateSine(
  freq: number,
  amplitude: number,
  durationSec: number,
  sampleRate: number = 44100
): Float64Array {
  const numSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float64Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = amplitude * Math.sin(2 * Math.PI * freq * i / sampleRate);
  }
  return samples;
}

/**
 * Generate stereo WAV with separate L/R content.
 */
function createStereoWav(
  left: Float64Array,
  right: Float64Array,
  sampleRate: number = 44100,
  bitsPerSample: number = 32,
): Buffer {
  const numFrames = Math.min(left.length, right.length);
  const interleaved = new Float64Array(numFrames * 2);
  for (let i = 0; i < numFrames; i++) {
    interleaved[i * 2] = left[i];
    interleaved[i * 2 + 1] = right[i];
  }
  return createTestWav(interleaved, sampleRate, 2, bitsPerSample);
}

describe('audioMetrics', () => {
  describe('analyzeAudio() — original metrics', () => {
    it('detects clipping in fully saturated signal', () => {
      const sampleRate = 44100;
      const samples = new Float64Array(sampleRate).fill(1.0);
      const wav = createTestWav(samples, sampleRate, 1, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.clippingPercent).toBe(100);
      expect(metrics.peakDbfs).toBeCloseTo(0, 0);
    });

    it('reports zero clipping for quiet signal', () => {
      const amplitude = 0.1;
      const samples = generateSine(440, amplitude, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.clippingPercent).toBe(0);
      expect(metrics.clippedSampleCount).toBe(0);
    });

    it('peak level matches known amplitude', () => {
      const amplitude = 0.5;
      const samples = generateSine(440, amplitude, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      const expectedPeakDbfs = 20 * Math.log10(amplitude);
      expect(metrics.peakDbfs).toBeCloseTo(expectedPeakDbfs, 0);
    });

    it('RMS level correct for sine wave', () => {
      const samples = generateSine(440, 1.0, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.rmsDbfs).toBeCloseTo(-3.01, 0);
    });

    it('dynamic range calculation correct', () => {
      const samples = generateSine(440, 1.0, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.dynamicRangeDb).toBeCloseTo(3.01, 0);
    });

    it('spectral centroid detects brightness', () => {
      const lowSamples = generateSine(200, 0.8, 1.0);
      const highSamples = generateSine(2000, 0.8, 1.0);

      const lowWav = createTestWav(lowSamples, 44100, 1, 32);
      const highWav = createTestWav(highSamples, 44100, 1, 32);

      const lowMetrics = analyzeAudio(lowWav);
      const highMetrics = analyzeAudio(highWav);

      expect(lowMetrics.spectralCentroidHz).toBeGreaterThan(100);
      expect(lowMetrics.spectralCentroidHz).toBeLessThan(350);
      expect(highMetrics.spectralCentroidHz).toBeGreaterThan(1700);
      expect(highMetrics.spectralCentroidHz).toBeLessThan(2300);
    });

    it('silence detection finds gaps', () => {
      const sampleRate = 44100;
      const sine1 = generateSine(440, 0.8, 0.5, sampleRate);
      const silence = new Float64Array(sampleRate);
      const sine2 = generateSine(440, 0.8, 0.5, sampleRate);

      const combined = new Float64Array(sine1.length + silence.length + sine2.length);
      combined.set(sine1, 0);
      combined.set(silence, sine1.length);
      combined.set(sine2, sine1.length + silence.length);

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.silenceRegions.length).toBe(1);
      expect(metrics.silenceRegions[0].durationSec).toBeCloseTo(1.0, 1);
      expect(metrics.totalSilenceSec).toBeCloseTo(1.0, 1);
    });

    it('onset detection counts transients', () => {
      const sampleRate = 44100;
      const segments: Float64Array[] = [];
      for (let i = 0; i < 4; i++) {
        if (i > 0) segments.push(new Float64Array(Math.floor(sampleRate * 0.2)));
        segments.push(generateSine(440, 0.8, 0.1, sampleRate));
      }

      const totalLength = segments.reduce((sum, s) => sum + s.length, 0);
      const combined = new Float64Array(totalLength);
      let offset = 0;
      for (const seg of segments) {
        combined.set(seg, offset);
        offset += seg.length;
      }

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav, { fftSize: 1024 });

      expect(metrics.onsetCount).toBeGreaterThanOrEqual(3);
      expect(metrics.onsetCount).toBeLessThanOrEqual(5);
    });

    it('handles stereo WAV correctly', () => {
      const sampleRate = 44100;
      const leftSine = generateSine(440, 0.8, 1.0, sampleRate);
      const rightSilence = new Float64Array(sampleRate);
      const wav = createStereoWav(leftSine, rightSilence, sampleRate, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.numChannels).toBe(2);
      expect(metrics.peakDbfs).toBeCloseTo(20 * Math.log10(0.8 / 2), 0);
    });

    it('metricsToJson produces valid JSON with all fields', () => {
      const samples = generateSine(440, 0.5, 0.5);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);
      const json = metricsToJson(metrics);

      const parsed = JSON.parse(json);
      // Original fields
      expect(parsed.durationSec).toBeDefined();
      expect(parsed.sampleRate).toBeDefined();
      expect(parsed.numChannels).toBeDefined();
      expect(parsed.clippingPercent).toBeDefined();
      expect(parsed.peakDbfs).toBeDefined();
      expect(parsed.rmsDbfs).toBeDefined();
      expect(parsed.dynamicRangeDb).toBeDefined();
      expect(parsed.spectralCentroidHz).toBeDefined();
      expect(parsed.spectralRolloffHz).toBeDefined();
      expect(parsed.silenceRegions).toBeDefined();
      expect(parsed.totalSilenceSec).toBeDefined();
      expect(parsed.onsetCount).toBeDefined();
      // New fields
      expect(parsed.crestFactor).toBeDefined();
      expect(parsed.integratedLufs).toBeDefined();
      expect(parsed.spectralFlatness).toBeDefined();
      expect(parsed.bandEnergy).toBeDefined();
      expect(parsed.spectralContrast).toBeDefined();
      expect(parsed.frequencyResponse).toBeDefined();
      expect(parsed.spectralFlux).toBeDefined();
      expect(parsed.averageAttackMs).toBeDefined();
      expect(parsed.attackTimes).toBeDefined();
      expect(parsed.stereoCorrelation).toBeDefined();
      expect(parsed.stereoWidth).toBeDefined();
      expect(parsed.harmonicToNoiseRatio).toBeDefined();
    });
  });

  describe('crest factor', () => {
    it('sine wave crest factor is ~1.414 (sqrt 2)', () => {
      const samples = generateSine(440, 0.8, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.crestFactor).toBeCloseTo(Math.SQRT2, 1);
    });

    it('DC signal has crest factor of 1.0', () => {
      const samples = new Float64Array(44100).fill(0.5);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.crestFactor).toBeCloseTo(1.0, 1);
    });
  });

  describe('spectral flatness', () => {
    it('pure sine wave has low spectral flatness', () => {
      const samples = generateSine(440, 0.8, 2.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.spectralFlatness).toBeLessThan(0.1);
    });

    it('white noise has high spectral flatness', () => {
      const sampleRate = 44100;
      const samples = new Float64Array(sampleRate * 2);
      let seed = 42;
      for (let i = 0; i < samples.length; i++) {
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF;
        samples[i] = ((seed >>> 0) / 0xFFFFFFFF) * 2 - 1;
      }
      const wav = createTestWav(samples, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.spectralFlatness).toBeGreaterThan(0.5);
    });
  });

  describe('per-band energy', () => {
    it('440Hz sine concentrates energy in low-mid band', () => {
      const samples = generateSine(440, 0.8, 2.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      // Low-mid (250-2000 Hz) should have the highest energy
      expect(metrics.bandEnergy['low-mid']).toBeGreaterThan(metrics.bandEnergy['brilliance']);
      expect(metrics.bandEnergy['low-mid']).toBeGreaterThan(metrics.bandEnergy['sub-bass']);
    });

    it('100Hz sine concentrates energy in bass band', () => {
      const samples = generateSine(100, 0.8, 2.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.bandEnergy['bass']).toBeGreaterThan(metrics.bandEnergy['presence']);
    });
  });

  describe('frequency response', () => {
    it('returns an array of frequency/magnitude points', () => {
      const samples = generateSine(440, 0.8, 2.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.frequencyResponse.length).toBeGreaterThan(0);
      expect(metrics.frequencyResponse.length).toBeLessThanOrEqual(260);
      expect(metrics.frequencyResponse[0]).toHaveProperty('freqHz');
      expect(metrics.frequencyResponse[0]).toHaveProperty('magnitudeDb');
    });
  });

  describe('spectral flux', () => {
    it('returns time series for flux', () => {
      const sampleRate = 44100;
      const segments: Float64Array[] = [];
      for (let i = 0; i < 4; i++) {
        if (i > 0) segments.push(new Float64Array(Math.floor(sampleRate * 0.2)));
        segments.push(generateSine(440, 0.8, 0.1, sampleRate));
      }
      const totalLength = segments.reduce((sum, s) => sum + s.length, 0);
      const combined = new Float64Array(totalLength);
      let offset = 0;
      for (const seg of segments) {
        combined.set(seg, offset);
        offset += seg.length;
      }

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav, { fftSize: 1024 });

      expect(metrics.spectralFlux.length).toBeGreaterThan(0);
      expect(metrics.spectralFlux[0]).toHaveProperty('timeSec');
      expect(metrics.spectralFlux[0]).toHaveProperty('flux');
    });
  });

  describe('attack times', () => {
    it('detects attack times for transient signals', () => {
      const sampleRate = 44100;
      const segments: Float64Array[] = [];
      for (let i = 0; i < 4; i++) {
        if (i > 0) segments.push(new Float64Array(Math.floor(sampleRate * 0.2)));
        segments.push(generateSine(440, 0.8, 0.1, sampleRate));
      }
      const totalLength = segments.reduce((sum, s) => sum + s.length, 0);
      const combined = new Float64Array(totalLength);
      let offset = 0;
      for (const seg of segments) {
        combined.set(seg, offset);
        offset += seg.length;
      }

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav, { fftSize: 1024 });

      expect(metrics.attackTimes.length).toBeGreaterThan(0);
      // Attack times should be positive and reasonably short
      for (const t of metrics.attackTimes) {
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThan(100); // <100ms
      }
      expect(metrics.averageAttackMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('stereo metrics', () => {
    it('mono signal has correlation 1.0 and width 0', () => {
      const samples = generateSine(440, 0.8, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.stereoCorrelation).toBe(1.0);
      expect(metrics.stereoWidth).toBe(0);
    });

    it('identical L/R has correlation 1.0', () => {
      const sine = generateSine(440, 0.8, 1.0);
      const wav = createStereoWav(sine, sine);
      const metrics = analyzeAudio(wav);

      expect(metrics.stereoCorrelation).toBeCloseTo(1.0, 2);
      expect(metrics.stereoWidth).toBeCloseTo(0, 2);
    });

    it('inverted L/R has correlation -1.0', () => {
      const sine = generateSine(440, 0.8, 1.0);
      const inverted = new Float64Array(sine.length);
      for (let i = 0; i < sine.length; i++) inverted[i] = -sine[i];

      const wav = createStereoWav(sine, inverted);
      const metrics = analyzeAudio(wav);

      expect(metrics.stereoCorrelation).toBeCloseTo(-1.0, 2);
      expect(metrics.stereoWidth).toBeCloseTo(0, 2); // width = 1 - |corr| = 0
    });

    it('uncorrelated signals have low correlation', () => {
      const sampleRate = 44100;
      const left = generateSine(440, 0.8, 2.0, sampleRate);
      const right = generateSine(557, 0.8, 2.0, sampleRate); // different frequency

      const wav = createStereoWav(left, right, sampleRate);
      const metrics = analyzeAudio(wav);

      expect(Math.abs(metrics.stereoCorrelation)).toBeLessThan(0.3);
      expect(metrics.stereoWidth).toBeGreaterThan(0.7);
    });
  });

  describe('LUFS integration', () => {
    it('includes integrated LUFS in metrics', () => {
      const samples = generateSine(1000, 0.1, 2.0, 48000);
      const wav = createTestWav(samples, 48000, 1, 32);
      const metrics = analyzeAudio(wav);

      expect(isFinite(metrics.integratedLufs)).toBe(true);
      expect(metrics.integratedLufs).toBeLessThan(0);
    });
  });

  describe('harmonic-to-noise ratio', () => {
    it('clean sine wave has high HNR', () => {
      const samples = generateSine(440, 0.8, 2.0);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);

      // Clean sine should have high HNR (>10 dB)
      expect(metrics.harmonicToNoiseRatio).toBeGreaterThan(10);
    });

    it('noise has low or zero HNR', () => {
      const sampleRate = 44100;
      const samples = new Float64Array(sampleRate * 2);
      let seed = 42;
      for (let i = 0; i < samples.length; i++) {
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF;
        samples[i] = ((seed >>> 0) / 0xFFFFFFFF) * 2 - 1;
      }
      const wav = createTestWav(samples, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav);

      // Noise should have low HNR (< 5 dB)
      expect(metrics.harmonicToNoiseRatio).toBeLessThan(5);
    });
  });

  describe('WAV round-trip tests', () => {
    it('WAV round-trip: 24-bit PCM', () => {
      const sampleRate = 44100;
      const original = generateSine(440, 0.7, 0.1, sampleRate);
      const wav = createTestWav(original, sampleRate, 1, 24);
      const parsed = parseWav(wav);

      expect(parsed.bitsPerSample).toBe(24);
      expect(parsed.numChannels).toBe(1);
      expect(parsed.sampleRate).toBe(sampleRate);

      for (let i = 0; i < original.length; i++) {
        expect(parsed.channels[0][i]).toBeCloseTo(original[i], 2);
      }
    });

    it('WAV round-trip: 32-bit float', () => {
      const sampleRate = 44100;
      const original = generateSine(440, 0.7, 0.1, sampleRate);
      const wav = createTestWav(original, sampleRate, 1, 32);
      const parsed = parseWav(wav);

      expect(parsed.bitsPerSample).toBe(32);

      for (let i = 0; i < original.length; i++) {
        expect(Math.abs(parsed.channels[0][i] - original[i])).toBeLessThan(1e-5);
      }
    });

    it('metrics consistent across WAV formats', () => {
      const sampleRate = 44100;
      const samples = generateSine(440, 0.7, 1.0, sampleRate);

      const wav16 = createTestWav(samples, sampleRate, 1, 16);
      const wav24 = createTestWav(samples, sampleRate, 1, 24);
      const wav32 = createTestWav(samples, sampleRate, 1, 32);

      const metrics16 = analyzeAudio(wav16);
      const metrics24 = analyzeAudio(wav24);
      const metrics32 = analyzeAudio(wav32);

      expect(Math.abs(metrics16.peakDbfs - metrics24.peakDbfs)).toBeLessThan(1.0);
      expect(Math.abs(metrics24.peakDbfs - metrics32.peakDbfs)).toBeLessThan(1.0);

      expect(Math.abs(metrics16.rmsDbfs - metrics24.rmsDbfs)).toBeLessThan(1.0);
      expect(Math.abs(metrics24.rmsDbfs - metrics32.rmsDbfs)).toBeLessThan(1.0);

      expect(Math.abs(metrics16.spectralCentroidHz - metrics24.spectralCentroidHz)).toBeLessThan(50);
      expect(Math.abs(metrics24.spectralCentroidHz - metrics32.spectralCentroidHz)).toBeLessThan(50);
    });
  });
});
