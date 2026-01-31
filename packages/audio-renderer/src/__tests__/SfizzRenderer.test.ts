import { isSfizzAvailable, getSalamanderSfzPath } from '../SfizzRenderer';

// Mock child_process
jest.mock('child_process', () => ({
  exec: jest.fn(),
}));

jest.mock('util', () => ({
  promisify: jest.fn((fn) => {
    return jest.fn().mockRejectedValue(new Error('not found'));
  }),
}));

describe('SfizzRenderer', () => {
  describe('isSfizzAvailable', () => {
    it('returns false when sfizz_render is not installed', async () => {
      const result = await isSfizzAvailable();
      expect(result).toBe(false);
    });
  });

  describe('getSalamanderSfzPath', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      jest.resetModules();
      process.env = { ...originalEnv };
    });

    afterAll(() => {
      process.env = originalEnv;
    });

    it('returns environment variable when set', () => {
      process.env.SALAMANDER_SFZ_PATH = '/custom/path/piano.sfz';
      // Need to re-import to pick up new env
      const { getSalamanderSfzPath: getPath } = require('../SfizzRenderer');
      expect(getPath()).toBe('/custom/path/piano.sfz');
    });

    it('returns default path when env not set', () => {
      delete process.env.SALAMANDER_SFZ_PATH;
      const result = getSalamanderSfzPath();
      expect(result).toContain('SalamanderGrandPiano');
      expect(result).toEndWith('.sfz');
    });
  });
});

// Custom matcher
expect.extend({
  toEndWith(received: string, suffix: string) {
    const pass = received.endsWith(suffix);
    return {
      message: () => `expected ${received} to end with ${suffix}`,
      pass,
    };
  },
});

declare global {
  namespace jest {
    interface Matchers<R> {
      toEndWith(suffix: string): R;
    }
  }
}
