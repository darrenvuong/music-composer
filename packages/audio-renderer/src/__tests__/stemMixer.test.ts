import { mixWavStems, applyGainToWav } from '../stemMixer';

/**
 * Create a minimal valid WAV buffer (44-byte header + sample data).
 * Produces a 16-bit stereo WAV at 48000 Hz with the given number of samples.
 */
function createMinimalWavBuffer(numSamples = 100): Buffer {
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const sampleRate = 48000;
  const dataSize = numSamples * blockAlign;
  const fileSize = 36 + dataSize; // 36 = header size minus 8 bytes for RIFF header

  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(fileSize, 4);
  buffer.write('WAVE', 8);

  // fmt  sub-chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // sub-chunk size
  buffer.writeUInt16LE(1, 20);  // audio format (PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28); // byte rate
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data sub-chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Fill with simple sine wave data for realism
  for (let i = 0; i < numSamples; i++) {
    const value = Math.floor(Math.sin(i * 0.1) * 16000);
    const offset = 44 + i * blockAlign;
    buffer.writeInt16LE(value, offset);      // left channel
    buffer.writeInt16LE(value, offset + 2);  // right channel
  }

  return buffer;
}

describe('stemMixer', () => {
  // -----------------------------------------------------------------------
  // mixWavStems
  // -----------------------------------------------------------------------
  describe('mixWavStems', () => {
    it('throws error for empty stems array', async () => {
      await expect(mixWavStems([])).rejects.toThrow('No stems to mix');
    });

    it('returns same buffer reference for single stem (no ffmpeg)', async () => {
      const singleStem = createMinimalWavBuffer();
      const result = await mixWavStems([singleStem]);
      // Should be the exact same buffer reference (identity check)
      expect(result).toBe(singleStem);
    });

    // Integration test: two-stem mix requires ffmpeg
    describe('multi-stem mixing (integration, requires ffmpeg)', () => {
      let ffmpegAvailable = false;

      beforeAll(async () => {
        try {
          const { exec } = require('child_process');
          const { promisify } = require('util');
          const execAsync = promisify(exec);
          await execAsync('ffmpeg -version');
          ffmpegAvailable = true;
        } catch {
          ffmpegAvailable = false;
        }
      });

      it('mixes two stems into a valid WAV buffer', async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping: ffmpeg not available');
          return;
        }

        const stem1 = createMinimalWavBuffer(4800); // 0.1s at 48kHz
        const stem2 = createMinimalWavBuffer(4800);
        const result = await mixWavStems([stem1, stem2]);

        expect(result).toBeInstanceOf(Buffer);
        expect(result.length).toBeGreaterThan(44); // At least a WAV header
        // Check RIFF header
        expect(result.slice(0, 4).toString()).toBe('RIFF');
        // Check WAVE format
        expect(result.slice(8, 12).toString()).toBe('WAVE');
      });
    });
  });

  // -----------------------------------------------------------------------
  // applyGainToWav
  // -----------------------------------------------------------------------
  describe('applyGainToWav', () => {
    it('returns same buffer reference for gain=1.0 (no ffmpeg)', async () => {
      const wavBuffer = createMinimalWavBuffer();
      const result = await applyGainToWav(wavBuffer, 1.0);
      // Should be the exact same buffer reference (identity check)
      expect(result).toBe(wavBuffer);
    });

    // Integration test: gain != 1.0 requires ffmpeg
    describe('gain adjustment (integration, requires ffmpeg)', () => {
      let ffmpegAvailable = false;

      beforeAll(async () => {
        try {
          const { exec } = require('child_process');
          const { promisify } = require('util');
          const execAsync = promisify(exec);
          await execAsync('ffmpeg -version');
          ffmpegAvailable = true;
        } catch {
          ffmpegAvailable = false;
        }
      });

      it('applies gain != 1.0 and returns valid WAV', async () => {
        if (!ffmpegAvailable) {
          console.log('Skipping: ffmpeg not available');
          return;
        }

        const wavBuffer = createMinimalWavBuffer(4800);
        const result = await applyGainToWav(wavBuffer, 0.5);

        expect(result).toBeInstanceOf(Buffer);
        expect(result.length).toBeGreaterThan(44);
        expect(result.slice(0, 4).toString()).toBe('RIFF');
      });
    });
  });
});
