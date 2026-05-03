import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import {
  generateImpulseResponseWav,
  applyReverbToWav,
  peakNormalizeWav,
  lufsNormalizeWav,
  applyHighShelfToWav,
} from '../reverb';
import { REVERB_DECAY, REVERB_WET_MIX } from '../audioConfig';

// Mock child_process.exec
jest.mock('child_process', () => ({
  exec: jest.fn(),
}));

import { exec } from 'child_process';

const mockExec = exec as unknown as jest.Mock;

describe('reverb', () => {
  beforeEach(() => {
    mockExec.mockReset();
  });

  describe('generateImpulseResponseWav', () => {
    let irPath: string;

    afterEach(async () => {
      // Clean up generated IR files
      if (irPath) {
        try {
          await fs.unlink(irPath);
        } catch {
          // ignore
        }
      }
    });

    it('generates a valid WAV file', async () => {
      const sampleRate = 44100;
      const decay = 1.0;
      irPath = await generateImpulseResponseWav(decay, sampleRate);

      const buf = await fs.readFile(irPath);

      // Check WAV header
      expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
      expect(buf.toString('ascii', 8, 12)).toBe('WAVE');
      expect(buf.toString('ascii', 12, 16)).toBe('fmt ');

      // PCM format = 1
      expect(buf.readUInt16LE(20)).toBe(1);
      // 2 channels
      expect(buf.readUInt16LE(22)).toBe(2);
      // Sample rate
      expect(buf.readUInt32LE(24)).toBe(sampleRate);
      // 16-bit
      expect(buf.readUInt16LE(34)).toBe(16);

      // data chunk
      expect(buf.toString('ascii', 36, 40)).toBe('data');

      // Expected data size: sampleRate * decay * 2 channels * 2 bytes
      const expectedDataSize = Math.floor(sampleRate * decay) * 2 * 2;
      expect(buf.readUInt32LE(40)).toBe(expectedDataSize);
      expect(buf.length).toBe(44 + expectedDataSize);
    });

    it('caches the file on repeated calls', async () => {
      const sampleRate = 22050;
      const decay = 0.5;

      irPath = await generateImpulseResponseWav(decay, sampleRate);
      const stat1 = await fs.stat(irPath);

      const irPath2 = await generateImpulseResponseWav(decay, sampleRate);
      const stat2 = await fs.stat(irPath2);

      expect(irPath).toBe(irPath2);
      // File should not have been rewritten (same mtime)
      expect(stat1.mtimeMs).toBe(stat2.mtimeMs);
    });
  });

  describe('applyReverbToWav', () => {
    it('calls ffmpeg with afir filter and correct dry/wet levels', async () => {
      // Create a minimal valid WAV buffer (44-byte header only)
      const wavHeader = Buffer.alloc(44);
      wavHeader.write('RIFF', 0);
      wavHeader.writeUInt32LE(36, 4);
      wavHeader.write('WAVE', 8);
      wavHeader.write('fmt ', 12);
      wavHeader.writeUInt32LE(16, 16);
      wavHeader.writeUInt16LE(1, 20);
      wavHeader.writeUInt16LE(2, 22);
      wavHeader.writeUInt32LE(44100, 24);
      wavHeader.writeUInt32LE(176400, 28);
      wavHeader.writeUInt16LE(4, 32);
      wavHeader.writeUInt16LE(16, 34);
      wavHeader.write('data', 36);
      wavHeader.writeUInt32LE(0, 40);

      // Mock execAsync to capture the command and write an output file
      mockExec.mockImplementation(
        (cmd: string, _opts: unknown, cb?: Function) => {
          // Support both (cmd, cb) and (cmd, opts, cb) signatures
          const callback = cb || (_opts as Function);

          // Extract output path from the command
          const match = cmd.match(/"([^"]+output\.wav)"/);
          if (match) {
            // Write a dummy output file synchronously
            const outPath = match[1];
            const fsSync = require('fs');
            fsSync.writeFileSync(outPath, wavHeader);
          }

          // Verify the command uses afir convolution in a split/mix graph
          expect(cmd).toContain('afir');
          expect(cmd).not.toContain('aecho');
          expect(cmd).toContain('-filter_complex');

          // Check dry/wet volume levels in the filter graph
          const dryLevel = (1 - REVERB_WET_MIX).toFixed(4);
          const wetLevel = REVERB_WET_MIX.toFixed(4);
          expect(cmd).toContain(`volume=${dryLevel}`);
          expect(cmd).toContain(`volume=${wetLevel}`);

          // Check split and mix structure
          expect(cmd).toContain('asplit');
          expect(cmd).toContain('amix');

          callback(null, { stdout: '', stderr: '' });
        }
      );

      const result = await applyReverbToWav(wavHeader);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockExec).toHaveBeenCalled();
    });

    it('uses custom decay and wetMix options', async () => {
      const wavHeader = Buffer.alloc(44);
      wavHeader.write('RIFF', 0);
      wavHeader.writeUInt32LE(36, 4);
      wavHeader.write('WAVE', 8);
      wavHeader.write('fmt ', 12);
      wavHeader.writeUInt32LE(16, 16);
      wavHeader.writeUInt16LE(1, 20);
      wavHeader.writeUInt16LE(2, 22);
      wavHeader.writeUInt32LE(48000, 24);
      wavHeader.writeUInt32LE(192000, 28);
      wavHeader.writeUInt16LE(4, 32);
      wavHeader.writeUInt16LE(16, 34);
      wavHeader.write('data', 36);
      wavHeader.writeUInt32LE(0, 40);

      const customDecay = 3.0;
      const customWet = 0.3;

      mockExec.mockImplementation(
        (cmd: string, _opts: unknown, cb?: Function) => {
          const callback = cb || (_opts as Function);

          const match = cmd.match(/"([^"]+output\.wav)"/);
          if (match) {
            const fsSync = require('fs');
            fsSync.writeFileSync(match[1], wavHeader);
          }

          // Verify custom dry/wet volume levels
          const dryLevel = (1 - customWet).toFixed(4);
          const wetLevel = customWet.toFixed(4);
          expect(cmd).toContain(`volume=${dryLevel}`);
          expect(cmd).toContain(`volume=${wetLevel}`);

          callback(null, { stdout: '', stderr: '' });
        }
      );

      await applyReverbToWav(wavHeader, {
        decay: customDecay,
        wetMix: customWet,
      });

      expect(mockExec).toHaveBeenCalled();
    });
  });

  describe('defaults', () => {
    it('exports correct default values', () => {
      expect(REVERB_DECAY).toBe(2.0);
      expect(REVERB_WET_MIX).toBe(0.15);
    });
  });

  // Helpers for tests below
  const buildMinimalWav = (): Buffer => {
    const wav = Buffer.alloc(44);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(2, 22);
    wav.writeUInt32LE(44100, 24);
    wav.writeUInt32LE(176400, 28);
    wav.writeUInt16LE(4, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(0, 40);
    return wav;
  };

  const writeOutputFile = (cmd: string, contents: Buffer) => {
    const match = cmd.match(/"([^"]+output\.wav)"/);
    if (match) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fsSync = require('fs');
      fsSync.writeFileSync(match[1], contents);
    }
  };

  describe('peakNormalizeWav', () => {
    it('returns the original buffer when peak is already within 0.1dB of target', async () => {
      const wav = buildMinimalWav();

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        // Detect pass: report a peak essentially at target (-0.05 dB from 0)
        callback(null, { stdout: 'max_volume: -0.05 dB', stderr: '' });
      });

      const result = await peakNormalizeWav(wav, 0);
      // Buffer is returned unchanged because adjustment < 0.1 dB
      expect(result).toBe(wav);
      // Only the detect pass runs — no second normalize call
      expect(mockExec).toHaveBeenCalledTimes(1);
      expect(mockExec.mock.calls[0][0]).toContain('volumedetect');
    });

    it('runs a 2nd ffmpeg pass with computed gain when adjustment is needed', async () => {
      const wav = buildMinimalWav();
      let pass = 0;

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        pass += 1;
        if (pass === 1) {
          // Detect pass: report a peak well below target so a gain is applied
          callback(null, { stdout: 'max_volume: -6.00 dB', stderr: '' });
        } else {
          // Normalize pass: should request a +6.00 dB volume bump
          expect(cmd).toContain('volume=6.00dB');
          writeOutputFile(cmd, wav);
          callback(null, { stdout: '', stderr: '' });
        }
      });

      const result = await peakNormalizeWav(wav, 0);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockExec).toHaveBeenCalledTimes(2);
    });

    it('returns the original buffer when peak detection cannot parse output', async () => {
      const wav = buildMinimalWav();

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        callback(null, { stdout: 'no max_volume in this output', stderr: '' });
      });

      const result = await peakNormalizeWav(wav, 0);
      expect(result).toBe(wav);
      expect(mockExec).toHaveBeenCalledTimes(1);
    });
  });

  describe('lufsNormalizeWav', () => {
    it('runs a 2-pass loudnorm with the parsed measured stats', async () => {
      const wav = buildMinimalWav();
      let pass = 0;

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        pass += 1;
        if (pass === 1) {
          expect(cmd).toContain('loudnorm');
          expect(cmd).toContain('print_format=json');
          // Synthesize the JSON loudnorm summary in stdout
          const stats = {
            input_i: '-18.5',
            input_lra: '7.2',
            input_tp: '-1.2',
            input_thresh: '-28.7',
            output_i: '-14.0',
          };
          callback(null, { stdout: JSON.stringify(stats), stderr: '' });
        } else {
          // Apply pass: should include the measured_* keys parsed from pass 1
          expect(cmd).toContain('measured_I=-18.5');
          expect(cmd).toContain('measured_LRA=7.2');
          expect(cmd).toContain('measured_TP=-1.2');
          expect(cmd).toContain('measured_thresh=-28.7');
          writeOutputFile(cmd, wav);
          callback(null, { stdout: '', stderr: '' });
        }
      });

      const result = await lufsNormalizeWav(wav);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockExec).toHaveBeenCalledTimes(2);
    });

    it('returns the original buffer when stats JSON cannot be parsed', async () => {
      const wav = buildMinimalWav();

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        callback(null, { stdout: 'loudnorm produced no JSON', stderr: '' });
      });

      const result = await lufsNormalizeWav(wav);
      expect(result).toBe(wav);
      expect(mockExec).toHaveBeenCalledTimes(1);
    });
  });

  describe('applyHighShelfToWav', () => {
    it('returns the original buffer (no ffmpeg call) when gain is 0 dB', async () => {
      const wav = buildMinimalWav();

      const result = await applyHighShelfToWav(wav, 0, 4000);
      expect(result).toBe(wav);
      expect(mockExec).not.toHaveBeenCalled();
    });

    it('invokes ffmpeg with a highshelf filter when gain is non-zero', async () => {
      const wav = buildMinimalWav();

      mockExec.mockImplementation((cmd: string, _opts: unknown, cb?: Function) => {
        const callback = cb || (_opts as Function);
        expect(cmd).toContain('highshelf=f=4000:g=4.5');
        writeOutputFile(cmd, wav);
        callback(null, { stdout: '', stderr: '' });
      });

      const result = await applyHighShelfToWav(wav, 4.5, 4000);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockExec).toHaveBeenCalledTimes(1);
    });
  });
});
