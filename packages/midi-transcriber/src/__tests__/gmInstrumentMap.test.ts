import { gmProgramToInstrumentId } from '../gmInstrumentMap';

describe('gmProgramToInstrumentId', () => {
  describe('channel 9 (drums)', () => {
    it('returns drum-kit regardless of program number', () => {
      expect(gmProgramToInstrumentId(0, 9)).toBe('drum-kit');
      expect(gmProgramToInstrumentId(40, 9)).toBe('drum-kit');
      expect(gmProgramToInstrumentId(127, 9)).toBe('drum-kit');
    });
  });

  describe('piano family (GM 0-7)', () => {
    it('maps acoustic grand piano (GM 0)', () => {
      expect(gmProgramToInstrumentId(0, 0)).toBe('piano');
    });

    it('maps bright piano (GM 1)', () => {
      expect(gmProgramToInstrumentId(1, 0)).toBe('bright-piano');
    });

    it('maps harpsichord (GM 6)', () => {
      expect(gmProgramToInstrumentId(6, 0)).toBe('harpsichord');
    });

    it('maps clavinet (GM 7)', () => {
      expect(gmProgramToInstrumentId(7, 0)).toBe('clavinet');
    });
  });

  describe('strings (GM 40-49)', () => {
    it('maps violin (GM 40)', () => {
      expect(gmProgramToInstrumentId(40, 0)).toBe('violin');
    });

    it('maps cello (GM 42)', () => {
      expect(gmProgramToInstrumentId(42, 0)).toBe('cello');
    });

    it('maps string ensemble 1 (GM 48) to its own ID', () => {
      expect(gmProgramToInstrumentId(48, 0)).toBe('string-ensemble-1');
    });

    it('maps string ensemble 2 (GM 49) to its own ID', () => {
      expect(gmProgramToInstrumentId(49, 0)).toBe('string-ensemble-2');
    });
  });

  describe('brass (GM 56-63)', () => {
    it('maps trumpet (GM 56)', () => {
      expect(gmProgramToInstrumentId(56, 0)).toBe('trumpet');
    });

    it('maps french horn (GM 60)', () => {
      expect(gmProgramToInstrumentId(60, 0)).toBe('french-horn');
    });

    it('maps brass section (GM 61)', () => {
      expect(gmProgramToInstrumentId(61, 0)).toBe('brass-section');
    });
  });

  describe('reed (GM 64-71)', () => {
    it('maps soprano sax (GM 64) to its own ID', () => {
      expect(gmProgramToInstrumentId(64, 0)).toBe('soprano-sax');
    });

    it('maps alto sax (GM 65)', () => {
      expect(gmProgramToInstrumentId(65, 0)).toBe('alto-saxophone');
    });

    it('maps baritone sax (GM 67) to its own ID', () => {
      expect(gmProgramToInstrumentId(67, 0)).toBe('baritone-sax');
    });

    it('maps clarinet (GM 71)', () => {
      expect(gmProgramToInstrumentId(71, 0)).toBe('clarinet');
    });
  });

  describe('pipe (GM 72-79)', () => {
    it('maps flute (GM 73)', () => {
      expect(gmProgramToInstrumentId(73, 0)).toBe('flute');
    });

    it('maps ocarina (GM 79)', () => {
      expect(gmProgramToInstrumentId(79, 0)).toBe('ocarina');
    });

    it('maps pan flute (GM 75)', () => {
      expect(gmProgramToInstrumentId(75, 0)).toBe('pan-flute');
    });
  });

  describe('synth instruments (GM 80-103)', () => {
    it('maps lead square (GM 80)', () => {
      expect(gmProgramToInstrumentId(80, 0)).toBe('lead-square');
    });

    it('maps pad warm (GM 89)', () => {
      expect(gmProgramToInstrumentId(89, 0)).toBe('pad-warm');
    });

    it('maps pad sweep (GM 95)', () => {
      expect(gmProgramToInstrumentId(95, 0)).toBe('pad-sweep');
    });

    it('maps fx atmosphere (GM 99)', () => {
      expect(gmProgramToInstrumentId(99, 0)).toBe('fx-atmosphere');
    });
  });

  describe('ethnic (GM 104-111)', () => {
    it('maps sitar (GM 104)', () => {
      expect(gmProgramToInstrumentId(104, 0)).toBe('sitar');
    });

    it('maps banjo (GM 105)', () => {
      expect(gmProgramToInstrumentId(105, 0)).toBe('banjo');
    });
  });

  describe('full 128-program coverage', () => {
    it('returns a kebab-case ID for every GM program (0-127)', () => {
      // Stronger than length>0 — catches a stub that returns "x" for everything.
      const KEBAB = /^[a-z][a-z0-9-]*$/;
      for (let i = 0; i <= 127; i++) {
        const id = gmProgramToInstrumentId(i, 0);
        expect(id).toMatch(KEBAB);
      }
    });

    it('does not collapse most programs to a single fallback', () => {
      // Per gmInstrumentMap.ts: every program has a specific mapping. If a
      // future change loses the table and falls back to "piano" for everything,
      // the unique-id count would drop. Expect close to 1:1.
      const ids = new Set(
        Array.from({ length: 128 }, (_, i) => gmProgramToInstrumentId(i, 0))
      );
      expect(ids.size).toBeGreaterThanOrEqual(120);
    });
  });

  describe('channel independence', () => {
    it('works on any non-drum channel', () => {
      expect(gmProgramToInstrumentId(40, 1)).toBe('violin');
      expect(gmProgramToInstrumentId(73, 5)).toBe('flute');
      expect(gmProgramToInstrumentId(79, 3)).toBe('ocarina');
    });
  });
});
