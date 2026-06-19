import {
  checkFfmpegInstalled,
  getBitrateForQuality,
  getFfmpegVersion,
  convertWavToMp3,
  FFmpegNotFoundError,
} from '../AudioConverter';
import ffmpeg from 'fluent-ffmpeg';

// Mock fluent-ffmpeg
jest.mock('fluent-ffmpeg', () => {
  // Object.assign so the mock fn carries the static getAvailableFormats method
  // with a proper type (a bare jest.fn() type has no such property).
  const mockFfmpeg = Object.assign(
    jest.fn(() => ({
      inputFormat: jest.fn().mockReturnThis(),
      audioCodec: jest.fn().mockReturnThis(),
      audioBitrate: jest.fn().mockReturnThis(),
      format: jest.fn().mockReturnThis(),
      on: jest.fn().mockReturnThis(),
      pipe: jest.fn().mockReturnThis(),
      ffprobe: jest.fn((cb) => cb(null)),
    })),
    { getAvailableFormats: jest.fn((cb) => cb(null, { mp3: {} })) }
  );

  return mockFfmpeg;
});

const mockFfmpeg = ffmpeg as unknown as jest.Mock & {
  getAvailableFormats: jest.Mock;
};

describe('AudioConverter', () => {
  describe('checkFfmpegInstalled', () => {
    it('returns true when ffmpeg is available', async () => {
      mockFfmpeg.getAvailableFormats.mockImplementationOnce(
        (cb: (err: Error | null, formats: unknown) => void) => cb(null, { mp3: {} })
      );
      const result = await checkFfmpegInstalled();
      expect(result).toBe(true);
    });

    it('returns false when getAvailableFormats reports an error', async () => {
      mockFfmpeg.getAvailableFormats.mockImplementationOnce(
        (cb: (err: Error | null, formats: unknown) => void) =>
          cb(new Error('ffmpeg missing'), null)
      );
      const result = await checkFfmpegInstalled();
      expect(result).toBe(false);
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

  describe('getFfmpegVersion', () => {
    it('returns null when ffmpeg is not available', async () => {
      mockFfmpeg.getAvailableFormats.mockImplementationOnce(
        (cb: (err: Error | null, formats: unknown) => void) =>
          cb(new Error('not installed'), null)
      );
      const result = await getFfmpegVersion();
      expect(result).toBeNull();
    });

    it('returns a version string when ffmpeg is available', async () => {
      mockFfmpeg.getAvailableFormats.mockImplementationOnce(
        (cb: (err: Error | null, formats: unknown) => void) => cb(null, { mp3: {} })
      );
      const result = await getFfmpegVersion();
      expect(typeof result).toBe('string');
      expect(result).toMatch(/FFmpeg/);
    });
  });

  describe('FFmpegNotFoundError', () => {
    it('exposes a clear name and install instructions', () => {
      const err = new FFmpegNotFoundError();
      expect(err).toBeInstanceOf(Error);
      expect(err.name).toBe('FFmpegNotFoundError');
      expect(err.message).toMatch(/FFmpeg is not installed/);
      // Surface install hints across all three platforms
      expect(err.message).toMatch(/brew install ffmpeg/);
      expect(err.message).toMatch(/apt-get install ffmpeg/);
      expect(err.message).toMatch(/choco install ffmpeg/);
    });
  });

  describe('convertWavToMp3', () => {
    it('throws FFmpegNotFoundError when ffmpeg is unavailable', async () => {
      mockFfmpeg.getAvailableFormats.mockImplementationOnce(
        (cb: (err: Error | null, formats: unknown) => void) =>
          cb(new Error('not installed'), null)
      );

      await expect(convertWavToMp3(Buffer.from('fake'))).rejects.toBeInstanceOf(
        FFmpegNotFoundError
      );
    });
  });
});
