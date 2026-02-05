import { describe, it, expect } from 'vitest';
import { PitchBuffer } from './pitchBuffer';

describe('PitchBuffer', () => {
  describe('constructor', () => {
    it('creates buffer with default max size of 10', () => {
      const buffer = new PitchBuffer();
      // Fill beyond default size
      for (let i = 0; i < 15; i++) {
        buffer.add(440, 0.9);
      }
      expect(buffer.size).toBe(10);
    });

    it('creates buffer with custom max size', () => {
      const buffer = new PitchBuffer(5);
      for (let i = 0; i < 10; i++) {
        buffer.add(440, 0.9);
      }
      expect(buffer.size).toBe(5);
    });
  });

  describe('add', () => {
    it('adds readings to the buffer', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);
      buffer.add(441, 0.85);
      expect(buffer.size).toBe(2);
    });

    it('maintains max size by dropping oldest readings', () => {
      const buffer = new PitchBuffer(3);
      buffer.add(440, 0.9);
      buffer.add(441, 0.85);
      buffer.add(442, 0.8);
      buffer.add(443, 0.75); // Should drop 440
      expect(buffer.size).toBe(3);
    });
  });

  describe('getStablePitch', () => {
    it('returns null when buffer has fewer readings than required', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);
      buffer.add(441, 0.85);
      expect(buffer.getStablePitch(3)).toBeNull();
    });

    it('returns weighted average when readings are consistent', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);
      buffer.add(440, 0.9);
      buffer.add(440, 0.9);
      const pitch = buffer.getStablePitch(3, 0.5);
      expect(pitch).toBeCloseTo(440, 5);
    });

    it('returns null when readings vary too much', () => {
      const buffer = new PitchBuffer(10);
      // A4 (440 Hz) and A#4 (466 Hz) are 1 semitone apart
      buffer.add(440, 0.9);  // A4
      buffer.add(466, 0.9);  // A#4
      buffer.add(440, 0.9);  // A4
      expect(buffer.getStablePitch(3, 0.5)).toBeNull();
    });

    it('accepts readings within semitone threshold', () => {
      const buffer = new PitchBuffer(10);
      // Frequencies within 0.5 semitones of A4 (440 Hz)
      buffer.add(438, 0.9);
      buffer.add(440, 0.9);
      buffer.add(442, 0.9);
      const pitch = buffer.getStablePitch(3, 0.5);
      expect(pitch).not.toBeNull();
    });

    it('weights average by clarity', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);  // High clarity
      buffer.add(440, 0.9);  // High clarity
      buffer.add(442, 0.1);  // Low clarity - should have less influence
      const pitch = buffer.getStablePitch(3, 1.0);
      expect(pitch).not.toBeNull();
      // Should be closer to 440 due to weighting
      expect(pitch!).toBeLessThan(441);
    });

    it('falls back to simple average when all clarity values are 0', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0);
      buffer.add(441, 0);
      buffer.add(442, 0);
      const pitch = buffer.getStablePitch(3, 1.0);
      expect(pitch).toBeCloseTo(441, 1);
    });

    it('uses only most recent readings', () => {
      const buffer = new PitchBuffer(10);
      // Add some old readings at different pitch
      buffer.add(220, 0.9);  // A3
      buffer.add(220, 0.9);
      buffer.add(220, 0.9);
      // Add new readings at A4
      buffer.add(440, 0.9);
      buffer.add(440, 0.9);
      buffer.add(440, 0.9);
      const pitch = buffer.getStablePitch(3, 0.5);
      expect(pitch).toBeCloseTo(440, 5);
    });
  });

  describe('clear', () => {
    it('removes all readings from the buffer', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);
      buffer.add(441, 0.85);
      buffer.add(442, 0.8);
      buffer.clear();
      expect(buffer.size).toBe(0);
    });
  });

  describe('size', () => {
    it('returns 0 for empty buffer', () => {
      const buffer = new PitchBuffer(10);
      expect(buffer.size).toBe(0);
    });

    it('returns correct count after adding readings', () => {
      const buffer = new PitchBuffer(10);
      buffer.add(440, 0.9);
      buffer.add(441, 0.85);
      expect(buffer.size).toBe(2);
    });
  });

  describe('humming-optimized stability', () => {
    it('returns pitch with relaxed threshold (1.5 semitones) when 2 samples within range', () => {
      const buffer = new PitchBuffer(10);
      // A3 (~220 Hz) and slightly flat A3 (~214 Hz) - about 0.5 semitones apart
      buffer.add(220, 0.7);
      buffer.add(214, 0.7);
      // With threshold of 1.5 semitones, this should return a stable pitch
      const pitch = buffer.getStablePitch(2, 1.5);
      expect(pitch).not.toBeNull();
      expect(pitch!).toBeGreaterThan(210);
      expect(pitch!).toBeLessThan(225);
    });

    it('rejects when samples vary by more than specified threshold', () => {
      const buffer = new PitchBuffer(10);
      // A3 (220 Hz) and Bb3 (233 Hz) - exactly 1 semitone apart
      buffer.add(220, 0.9);
      buffer.add(233, 0.9);
      // With threshold of 0.5 semitones, this should reject
      expect(buffer.getStablePitch(2, 0.5)).toBeNull();
    });

    it('handles humming-like frequency variance (A3 to Bb3 range, ~2% variance)', () => {
      const buffer = new PitchBuffer(10);
      // Simulate natural humming variance around A3 (220 Hz)
      // Natural humming can vary by ~1-1.5 semitones due to breath control
      buffer.add(220, 0.65);  // A3
      buffer.add(223, 0.70);  // Slightly sharp A3
      buffer.add(217, 0.68);  // Slightly flat A3
      // With 1.5 semitone threshold, all within ~0.25 semitones of 220 Hz
      const pitch = buffer.getStablePitch(3, 1.5);
      expect(pitch).not.toBeNull();
    });

    it('works with just 2 required samples for faster response', () => {
      const buffer = new PitchBuffer(5);
      buffer.add(440, 0.65);
      buffer.add(442, 0.68);
      // Only 2 samples, but that should be enough
      const pitch = buffer.getStablePitch(2, 1.0);
      expect(pitch).not.toBeNull();
    });

    it('accepts humming with lower clarity values (0.65 typical for humming)', () => {
      const buffer = new PitchBuffer(10);
      // Lower clarity typical of humming
      buffer.add(330, 0.65); // E4
      buffer.add(332, 0.62);
      buffer.add(328, 0.68);
      const pitch = buffer.getStablePitch(3, 1.5);
      expect(pitch).not.toBeNull();
      // Weighted average should still work with low clarity
      expect(pitch!).toBeGreaterThan(325);
      expect(pitch!).toBeLessThan(335);
    });
  });
});
