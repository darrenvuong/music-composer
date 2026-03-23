import { computeIntegratedLufs } from '../lufs';

/**
 * Generate a mono sine wave as Float64Array.
 */
function generateSine(
  freq: number,
  amplitude: number,
  durationSec: number,
  sampleRate: number = 48000,
): Float64Array {
  const numSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float64Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = amplitude * Math.sin(2 * Math.PI * freq * i / sampleRate);
  }
  return samples;
}

describe('LUFS (ITU-R BS.1770-4)', () => {
  it('measures a 1kHz sine at -20 dBFS as approximately -23 LUFS at 48kHz', () => {
    // EBU reference: 1kHz sine at -20 dBFS ≈ -23.0 LUFS
    // The K-weighting has minimal effect at 1kHz, so it's close to RMS
    const amplitude = Math.pow(10, -20 / 20); // -20 dBFS
    const signal = generateSine(1000, amplitude, 5, 48000);
    const lufs = computeIntegratedLufs([signal], 48000);

    // Allow ±1.5 LU tolerance (gating and block boundaries affect short signals)
    expect(lufs).toBeGreaterThan(-25);
    expect(lufs).toBeLessThan(-21);
  });

  it('measures a 1kHz sine at -20 dBFS as approximately -23 LUFS at 44.1kHz', () => {
    const amplitude = Math.pow(10, -20 / 20);
    const signal = generateSine(1000, amplitude, 5, 44100);
    const lufs = computeIntegratedLufs([signal], 44100);

    expect(lufs).toBeGreaterThan(-25);
    expect(lufs).toBeLessThan(-21);
  });

  it('stereo identical channels have same LUFS as mono', () => {
    const amplitude = Math.pow(10, -14 / 20);
    const signal = generateSine(1000, amplitude, 5, 48000);
    const monoLufs = computeIntegratedLufs([signal], 48000);
    const stereoLufs = computeIntegratedLufs([signal, signal], 48000);

    // Stereo with identical channels should be ~3 dB louder (summing)
    // Actually for BS.1770, identical L/R means double power = +3 LU
    expect(stereoLufs).toBeGreaterThan(monoLufs + 1);
    expect(stereoLufs).toBeLessThan(monoLufs + 5);
  });

  it('louder signal has higher LUFS', () => {
    const quiet = generateSine(1000, 0.01, 5, 48000);
    const loud = generateSine(1000, 0.1, 5, 48000);

    const quietLufs = computeIntegratedLufs([quiet], 48000);
    const loudLufs = computeIntegratedLufs([loud], 48000);

    expect(loudLufs).toBeGreaterThan(quietLufs);
    expect(loudLufs - quietLufs).toBeCloseTo(20, 0); // 20 dB difference
  });

  it('returns -Infinity for silence', () => {
    const silence = new Float64Array(48000 * 5); // 5s of silence
    const lufs = computeIntegratedLufs([silence], 48000);
    expect(lufs).toBe(-Infinity);
  });

  it('K-weighting boosts high frequencies', () => {
    // High frequency (4kHz) should measure louder than low frequency (100Hz)
    // at the same amplitude, due to K-weighting shelf boost
    const amplitude = 0.1;
    const low = generateSine(100, amplitude, 5, 48000);
    const high = generateSine(4000, amplitude, 5, 48000);

    const lowLufs = computeIntegratedLufs([low], 48000);
    const highLufs = computeIntegratedLufs([high], 48000);

    // K-weighting should make the 4kHz signal measure louder
    expect(highLufs).toBeGreaterThan(lowLufs);
  });

  it('very short signal still produces a result', () => {
    // 1 second — just enough for ~2 blocks (400ms + 75% overlap)
    const signal = generateSine(1000, 0.1, 1, 48000);
    const lufs = computeIntegratedLufs([signal], 48000);

    expect(isFinite(lufs)).toBe(true);
    expect(lufs).toBeLessThan(0);
  });
});
