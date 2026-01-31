import { checkFfmpegInstalled, getBitrateForQuality } from '../AudioConverter';

// Mock fluent-ffmpeg
jest.mock('fluent-ffmpeg', () => {
  const mockFfmpeg = jest.fn(() => ({
    inputFormat: jest.fn().mockReturnThis(),
    audioCodec: jest.fn().mockReturnThis(),
    audioBitrate: jest.fn().mockReturnThis(),
    format: jest.fn().mockReturnThis(),
    on: jest.fn().mockReturnThis(),
    pipe: jest.fn().mockReturnThis(),
    ffprobe: jest.fn((cb) => cb(null)),
  }));

  mockFfmpeg.getAvailableFormats = jest.fn((cb) => cb(null, { mp3: {} }));

  return mockFfmpeg;
});

describe('AudioConverter', () => {
  describe('checkFfmpegInstalled', () => {
    it('returns true when ffmpeg is available', async () => {
      const result = await checkFfmpegInstalled();
      expect(result).toBe(true);
    });
  });

  describe('getBitrateForQuality', () => {
    it('returns 128k for standard quality', () => {
      expect(getBitrateForQuality('standard')).toBe('128k');
    });

    it('returns 192k for high quality', () => {
      expect(getBitrateForQuality('high')).toBe('192k');
    });

    it('returns 320k for studio quality', () => {
      expect(getBitrateForQuality('studio')).toBe('320k');
    });
  });
});
