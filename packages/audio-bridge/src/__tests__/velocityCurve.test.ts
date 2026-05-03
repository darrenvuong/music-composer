// Mock music-engine to avoid pulling react-native through its barrel exports.
// We re-export applyVelocityCurve from music-engine; a stub identity function is
// enough — these tests only exercise the local runtime setting state.
jest.mock('music-engine', () => ({
  applyVelocityCurve: (v: number) => v,
}));

import {
  getVelocityCurve,
  setVelocityCurve,
  applyVelocityCurve,
  type VelocityCurve,
} from '../velocityCurve';

describe('velocityCurve runtime setting', () => {
  // Reset to the documented default after each test so module-level state
  // doesn't bleed across cases.
  afterEach(() => {
    setVelocityCurve('square');
  });

  it('defaults to "square" on first read', () => {
    expect(getVelocityCurve()).toBe('square');
  });

  it.each<VelocityCurve>(['linear', 'square', 'logarithmic'])(
    'persists the curve across get/set for %s',
    (curve) => {
      setVelocityCurve(curve);
      expect(getVelocityCurve()).toBe(curve);
    }
  );

  it('re-exports applyVelocityCurve from music-engine', () => {
    expect(applyVelocityCurve(0.42)).toBe(0.42);
  });
});
