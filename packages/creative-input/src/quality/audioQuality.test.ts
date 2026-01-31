import { describe, it, expect } from 'vitest';
import { estimateAudioQuality, isQualitySufficient, SNR_THRESHOLDS } from './audioQuality';

describe('estimateAudioQuality', () => {
  it('returns excellent rating for high SNR (signal much stronger than noise)', () => {
    // Signal at 0.5, noise at 0.05 -> SNR ~20dB
    const quality = estimateAudioQuality(0.5, 0.05);
    expect(quality.rating).toBe('excellent');
    expect(quality.snrDb).toBeGreaterThanOrEqual(SNR_THRESHOLDS.excellent);
  });

  it('returns acceptable or better rating for moderate SNR', () => {
    // Signal at 0.5, noise at 0.1 -> SNR ~14dB
    const quality = estimateAudioQuality(0.5, 0.1);
    expect(['good', 'excellent', 'acceptable']).toContain(quality.rating);
    expect(quality.snrDb).toBeGreaterThanOrEqual(SNR_THRESHOLDS.acceptable);
  });

  it('returns poor/very-poor rating for low SNR (noise close to signal)', () => {
    // Signal at 0.1, noise at 0.08 -> SNR ~2dB
    const quality = estimateAudioQuality(0.1, 0.08);
    expect(['poor', 'very-poor']).toContain(quality.rating);
    expect(quality.snrDb).toBeLessThan(SNR_THRESHOLDS.acceptable);
  });

  it('returns very-poor rating when noise exceeds signal', () => {
    const quality = estimateAudioQuality(0.1, 0.5);
    expect(quality.rating).toBe('very-poor');
    expect(quality.snrDb).toBeLessThan(0);
  });

  it('handles zero signal (returns very-poor)', () => {
    const quality = estimateAudioQuality(0, 0.1);
    expect(quality.rating).toBe('very-poor');
    expect(quality.snrDb).toBeLessThan(0);
  });

  it('handles zero noise (returns excellent)', () => {
    const quality = estimateAudioQuality(0.5, 0);
    expect(quality.rating).toBe('excellent');
    expect(quality.snrDb).toBeGreaterThan(0);
  });

  it('handles both zero values', () => {
    const quality = estimateAudioQuality(0, 0);
    expect(quality.snrDb).toBe(0);
  });

  it('handles negative signal (treats as 0)', () => {
    const quality = estimateAudioQuality(-0.5, 0.1);
    expect(quality.rating).toBe('very-poor');
  });

  it('handles negative noise (treats as 0)', () => {
    const quality = estimateAudioQuality(0.5, -0.1);
    expect(quality.rating).toBe('excellent');
  });

  it('handles NaN signal', () => {
    const quality = estimateAudioQuality(NaN, 0.1);
    expect(quality.rating).toBe('very-poor');
  });

  it('handles NaN noise', () => {
    const quality = estimateAudioQuality(0.5, NaN);
    expect(quality.rating).toBe('excellent');
  });

  it('includes appropriate message', () => {
    const excellent = estimateAudioQuality(0.5, 0.01);
    expect(excellent.message).toContain('Excellent');

    const poor = estimateAudioQuality(0.1, 0.08);
    expect(poor.message).toBeDefined();
    expect(poor.message.length).toBeGreaterThan(0);
  });

  it('returns numeric rmsDb value', () => {
    const quality = estimateAudioQuality(0.5, 0.1);
    expect(typeof quality.rmsDb).toBe('number');
    expect(Number.isFinite(quality.rmsDb)).toBe(true);
  });

  it('calculates correct SNR for known values', () => {
    // Signal 0.1 = -20dB, Noise 0.01 = -40dB, SNR = 20dB
    const quality = estimateAudioQuality(0.1, 0.01);
    expect(quality.snrDb).toBeCloseTo(20, 0);
  });
});

describe('isQualitySufficient', () => {
  it('returns true for excellent quality', () => {
    const quality = estimateAudioQuality(0.5, 0.01);
    expect(quality.rating).toBe('excellent');
    expect(isQualitySufficient(quality)).toBe(true);
  });

  it('returns true for good quality', () => {
    // Target ~16dB SNR for good rating
    const quality = estimateAudioQuality(0.5, 0.08);
    expect(quality.rating).toBe('good');
    expect(isQualitySufficient(quality)).toBe(true);
  });

  it('returns true for acceptable quality', () => {
    // Target ~12dB SNR for acceptable rating
    const quality = estimateAudioQuality(0.5, 0.125);
    expect(quality.rating).toBe('acceptable');
    expect(isQualitySufficient(quality)).toBe(true);
  });

  it('returns false for poor quality', () => {
    // Target ~7dB SNR for poor rating
    const quality = estimateAudioQuality(0.1, 0.045);
    expect(quality.rating).toBe('poor');
    expect(isQualitySufficient(quality)).toBe(false);
  });

  it('returns false for very-poor quality', () => {
    const quality = estimateAudioQuality(0.1, 0.5);
    expect(quality.rating).toBe('very-poor');
    expect(isQualitySufficient(quality)).toBe(false);
  });
});

describe('SNR_THRESHOLDS', () => {
  it('has correct threshold values', () => {
    expect(SNR_THRESHOLDS.excellent).toBe(18);
    expect(SNR_THRESHOLDS.good).toBe(15);
    expect(SNR_THRESHOLDS.acceptable).toBe(10);
    expect(SNR_THRESHOLDS.poor).toBe(5);
  });

  it('thresholds are in decreasing order', () => {
    expect(SNR_THRESHOLDS.excellent).toBeGreaterThan(SNR_THRESHOLDS.good);
    expect(SNR_THRESHOLDS.good).toBeGreaterThan(SNR_THRESHOLDS.acceptable);
    expect(SNR_THRESHOLDS.acceptable).toBeGreaterThan(SNR_THRESHOLDS.poor);
  });
});
