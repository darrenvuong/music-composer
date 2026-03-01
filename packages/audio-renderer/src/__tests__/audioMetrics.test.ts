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

describe('audioMetrics', () => {
  describe('analyzeAudio()', () => {
    it('detects clipping in fully saturated signal', () => {
      // 1 second of all 1.0 values
      const sampleRate = 44100;
      const samples = new Float64Array(sampleRate).fill(1.0);
      const wav = createTestWav(samples, sampleRate, 1, 32); // Use 32-bit float for exact 1.0

      const metrics = analyzeAudio(wav);

      expect(metrics.clippingPercent).toBe(100);
      expect(metrics.peakDbfs).toBeCloseTo(0, 0);
    });

    it('reports zero clipping for quiet signal', () => {
      // 1-second sine at -20 dBFS (amplitude ~0.1)
      const amplitude = 0.1;
      const samples = generateSine(440, amplitude, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      expect(metrics.clippingPercent).toBe(0);
      expect(metrics.clippedSampleCount).toBe(0);
    });

    it('peak level matches known amplitude', () => {
      // Sine at amplitude 0.5 -> peak should be -6.02 dBFS
      const amplitude = 0.5;
      const samples = generateSine(440, amplitude, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      const expectedPeakDbfs = 20 * Math.log10(amplitude); // -6.02 dBFS
      expect(metrics.peakDbfs).toBeCloseTo(expectedPeakDbfs, 0); // within 0.5 dB
    });

    it('RMS level correct for sine wave', () => {
      // Sine of amplitude 1.0 has RMS = 1/sqrt(2) -> -3.01 dBFS
      const samples = generateSine(440, 1.0, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      // RMS of sine = A/sqrt(2), dBFS = 20*log10(1/sqrt(2)) = -3.01
      expect(metrics.rmsDbfs).toBeCloseTo(-3.01, 0); // within 0.5 dB
    });

    it('dynamic range calculation correct', () => {
      const samples = generateSine(440, 1.0, 1.0);
      const wav = createTestWav(samples, 44100, 1, 32);

      const metrics = analyzeAudio(wav);

      // Peak ~0 dBFS, RMS ~-3.01 dBFS -> dynamic range ~3.01 dB
      expect(metrics.dynamicRangeDb).toBeCloseTo(3.01, 0);
    });

    it('spectral centroid detects brightness', () => {
      // Low frequency (200 Hz) vs high frequency (2000 Hz)
      const lowSamples = generateSine(200, 0.8, 1.0);
      const highSamples = generateSine(2000, 0.8, 1.0);

      const lowWav = createTestWav(lowSamples, 44100, 1, 32);
      const highWav = createTestWav(highSamples, 44100, 1, 32);

      const lowMetrics = analyzeAudio(lowWav);
      const highMetrics = analyzeAudio(highWav);

      // Low frequency signal: centroid should be near 200 Hz
      expect(lowMetrics.spectralCentroidHz).toBeGreaterThan(100);
      expect(lowMetrics.spectralCentroidHz).toBeLessThan(350);

      // High frequency signal: centroid should be near 2000 Hz
      expect(highMetrics.spectralCentroidHz).toBeGreaterThan(1700);
      expect(highMetrics.spectralCentroidHz).toBeLessThan(2300);
    });

    it('silence detection finds gaps', () => {
      const sampleRate = 44100;
      // 0.5s sine + 1.0s silence + 0.5s sine
      const sine1 = generateSine(440, 0.8, 0.5, sampleRate);
      const silence = new Float64Array(sampleRate); // 1.0s of silence
      const sine2 = generateSine(440, 0.8, 0.5, sampleRate);

      const combined = new Float64Array(sine1.length + silence.length + sine2.length);
      combined.set(sine1, 0);
      combined.set(silence, sine1.length);
      combined.set(sine2, sine1.length + silence.length);

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav);

      // Should detect 1 silence region
      expect(metrics.silenceRegions.length).toBe(1);
      expect(metrics.silenceRegions[0].durationSec).toBeCloseTo(1.0, 1);
      expect(metrics.totalSilenceSec).toBeCloseTo(1.0, 1);
    });

    it('onset detection counts transients', () => {
      const sampleRate = 44100;
      // 4 bursts: 0.1s sine separated by 0.2s silence
      const burstDuration = 0.1;
      const silenceDuration = 0.2;
      const segments: Float64Array[] = [];

      for (let i = 0; i < 4; i++) {
        if (i > 0) {
          segments.push(new Float64Array(Math.floor(sampleRate * silenceDuration)));
        }
        segments.push(generateSine(440, 0.8, burstDuration, sampleRate));
      }

      const totalLength = segments.reduce((sum, s) => sum + s.length, 0);
      const combined = new Float64Array(totalLength);
      let offset = 0;
      for (const seg of segments) {
        combined.set(seg, offset);
        offset += seg.length;
      }

      const wav = createTestWav(combined, sampleRate, 1, 32);
      const metrics = analyzeAudio(wav, { fftSize: 1024 }); // Smaller FFT for short bursts

      // Should detect approximately 4 onsets (+/-1 tolerance)
      expect(metrics.onsetCount).toBeGreaterThanOrEqual(3);
      expect(metrics.onsetCount).toBeLessThanOrEqual(5);
    });

    it('handles stereo WAV correctly', () => {
      const sampleRate = 44100;
      const durationSec = 1.0;
      const numFrames = sampleRate * durationSec;

      // Left: sine, Right: silence -> interleaved
      const leftSine = generateSine(440, 0.8, durationSec, sampleRate);
      const interleaved = new Float64Array(numFrames * 2);
      for (let i = 0; i < numFrames; i++) {
        interleaved[i * 2] = leftSine[i];     // left
        interleaved[i * 2 + 1] = 0;           // right (silence)
      }

      const wav = createTestWav(interleaved, sampleRate, 2, 32);
      const metrics = analyzeAudio(wav);

      expect(metrics.numChannels).toBe(2);
      // Mixed signal: amplitude is halved (0.4), peak ~ -7.96 dBFS
      // The peak of the mono mix should be around amplitude/2 = 0.4
      expect(metrics.peakDbfs).toBeCloseTo(20 * Math.log10(0.8 / 2), 0);
    });

    it('metricsToJson produces valid JSON', () => {
      const samples = generateSine(440, 0.5, 0.5);
      const wav = createTestWav(samples, 44100, 1, 32);
      const metrics = analyzeAudio(wav);
      const json = metricsToJson(metrics);

      const parsed = JSON.parse(json);
      expect(parsed.durationSec).toBeDefined();
      expect(parsed.sampleRate).toBeDefined();
      expect(parsed.numChannels).toBeDefined();
      expect(parsed.clippingPercent).toBeDefined();
      expect(parsed.clippedSampleCount).toBeDefined();
      expect(parsed.peakDbfs).toBeDefined();
      expect(parsed.rmsDbfs).toBeDefined();
      expect(parsed.dynamicRangeDb).toBeDefined();
      expect(parsed.spectralCentroidHz).toBeDefined();
      expect(parsed.spectralRolloffHz).toBeDefined();
      expect(parsed.silenceRegions).toBeDefined();
      expect(parsed.totalSilenceSec).toBeDefined();
      expect(parsed.onsetCount).toBeDefined();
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

      // 24-bit quantization tolerance: 1/2^23 ~= 1.19e-7, but round-trip error is larger
      for (let i = 0; i < original.length; i++) {
        expect(parsed.channels[0][i]).toBeCloseTo(original[i], 2); // within 0.005
      }
    });

    it('WAV round-trip: 32-bit float', () => {
      const sampleRate = 44100;
      const original = generateSine(440, 0.7, 0.1, sampleRate);
      const wav = createTestWav(original, sampleRate, 1, 32);
      const parsed = parseWav(wav);

      expect(parsed.bitsPerSample).toBe(32);

      // Float32 precision: ~7 significant digits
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

      // Peak dBFS should agree within 1.0 dB across formats
      expect(Math.abs(metrics16.peakDbfs - metrics24.peakDbfs)).toBeLessThan(1.0);
      expect(Math.abs(metrics24.peakDbfs - metrics32.peakDbfs)).toBeLessThan(1.0);

      // RMS dBFS should agree within 1.0 dB
      expect(Math.abs(metrics16.rmsDbfs - metrics24.rmsDbfs)).toBeLessThan(1.0);
      expect(Math.abs(metrics24.rmsDbfs - metrics32.rmsDbfs)).toBeLessThan(1.0);

      // Spectral centroid should agree within 50 Hz
      expect(Math.abs(metrics16.spectralCentroidHz - metrics24.spectralCentroidHz)).toBeLessThan(50);
      expect(Math.abs(metrics24.spectralCentroidHz - metrics32.spectralCentroidHz)).toBeLessThan(50);
    });
  });
});
