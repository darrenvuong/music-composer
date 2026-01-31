import { QUALITY_SAMPLE_RATES, QUALITY_BITRATES } from '../types';
import type { AudioQuality, AudioFormat, RenderOptions, RenderResult } from '../types';

describe('Audio Renderer Types', () => {
  describe('QUALITY_SAMPLE_RATES', () => {
    it('has correct sample rate for standard quality', () => {
      expect(QUALITY_SAMPLE_RATES.standard).toBe(44100);
    });

    it('has correct sample rate for high quality', () => {
      expect(QUALITY_SAMPLE_RATES.high).toBe(48000);
    });

    it('has correct sample rate for studio quality', () => {
      expect(QUALITY_SAMPLE_RATES.studio).toBe(96000);
    });
  });

  describe('QUALITY_BITRATES', () => {
    it('has correct bitrate for standard quality', () => {
      expect(QUALITY_BITRATES.standard).toBe('128k');
    });

    it('has correct bitrate for high quality', () => {
      expect(QUALITY_BITRATES.high).toBe('192k');
    });

    it('has correct bitrate for studio quality', () => {
      expect(QUALITY_BITRATES.studio).toBe('320k');
    });
  });

  describe('Type definitions', () => {
    it('AudioQuality accepts valid values', () => {
      const qualities: AudioQuality[] = ['standard', 'high', 'studio'];
      expect(qualities).toHaveLength(3);
    });

    it('AudioFormat accepts valid values', () => {
      const formats: AudioFormat[] = ['wav', 'mp3'];
      expect(formats).toHaveLength(2);
    });

    it('RenderOptions can be constructed', () => {
      const options: RenderOptions = {
        sampleRate: 48000,
        quality: 'high',
        format: 'wav',
        soundfontPath: '/path/to/soundfont.sf2',
      };
      expect(options.quality).toBe('high');
    });

    it('RenderResult can be constructed', () => {
      const result: RenderResult = {
        buffer: Buffer.from([]),
        format: 'wav',
        sampleRate: 48000,
        durationSeconds: 10.5,
      };
      expect(result.format).toBe('wav');
    });
  });
});
