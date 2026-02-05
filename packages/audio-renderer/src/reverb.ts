/**
 * Reverb processing for backend audio exports.
 *
 * This module provides convolution reverb using a synthetic impulse response
 * that matches the frontend Web Audio API reverb for consistent sound.
 */

/**
 * Default reverb parameters matching frontend (notePlayer.web.ts)
 */
export const DEFAULT_REVERB_DECAY = 2.0;
export const DEFAULT_WET_MIX = 0.15; // 15% wet, 85% dry

/**
 * Options for reverb processing
 */
export interface ReverbOptions {
  /** Decay time in seconds (default: 2.0) */
  decay?: number;
  /** Wet/dry mix: 0 = fully dry, 1 = fully wet (default: 0.15) */
  wetMix?: number;
  /** Impulse response duration in seconds (default: 2.0) */
  duration?: number;
}

/**
 * Create a synthetic impulse response for room reverb.
 * Uses exponentially decaying white noise, matching the frontend algorithm.
 *
 * @param sampleRate - Sample rate in Hz
 * @param duration - Duration of impulse response in seconds
 * @param decay - Decay factor (higher = longer decay)
 * @returns Stereo impulse response as interleaved Float32Array [L0, R0, L1, R1, ...]
 */
export function createReverbImpulse(
  sampleRate: number,
  duration: number = 2.0,
  decay: number = DEFAULT_REVERB_DECAY
): Float32Array {
  const length = Math.floor(sampleRate * duration);
  // Stereo interleaved: [left0, right0, left1, right1, ...]
  const impulse = new Float32Array(length * 2);

  for (let i = 0; i < length; i++) {
    // Exponentially decaying envelope (matches frontend createReverbImpulse)
    const envelope = Math.exp(-i / ((sampleRate * decay) / 3));

    // Random white noise for both channels (independent randomness per channel)
    impulse[i * 2] = (Math.random() * 2 - 1) * envelope; // Left
    impulse[i * 2 + 1] = (Math.random() * 2 - 1) * envelope; // Right
  }

  return impulse;
}

/**
 * Apply convolution reverb to stereo audio samples.
 * Uses direct convolution (time-domain) for simplicity.
 *
 * @param left - Left channel samples
 * @param right - Right channel samples
 * @param impulseLeft - Left channel impulse response
 * @param impulseRight - Right channel impulse response
 * @param wetMix - Wet/dry mix (0-1)
 * @returns Processed stereo audio as { left, right }
 */
export function applyReverb(
  left: Float32Array,
  right: Float32Array,
  impulseLeft: Float32Array,
  impulseRight: Float32Array,
  wetMix: number = DEFAULT_WET_MIX
): { left: Float32Array; right: Float32Array } {
  const dryMix = 1 - wetMix;
  const inputLength = left.length;
  const impulseLength = impulseLeft.length;

  // Output length is input + impulse - 1 for full convolution
  // But we'll truncate to original length for same-size output
  const outputLeft = new Float32Array(inputLength);
  const outputRight = new Float32Array(inputLength);

  // Direct convolution (time-domain)
  // This is O(n*m) but acceptable for audio lengths we deal with
  // For very long audio, FFT-based convolution would be faster

  // Pre-calculate wet signal via convolution
  const wetLeft = new Float32Array(inputLength);
  const wetRight = new Float32Array(inputLength);

  // Convolve: output[n] = sum(input[k] * impulse[n-k]) for k=0 to n
  for (let n = 0; n < inputLength; n++) {
    let sumLeft = 0;
    let sumRight = 0;

    // Limit convolution window to avoid out-of-bounds
    const maxK = Math.min(n + 1, impulseLength);

    for (let k = 0; k < maxK; k++) {
      const inputIdx = n - k;
      if (inputIdx >= 0 && inputIdx < inputLength) {
        sumLeft += left[inputIdx] * impulseLeft[k];
        sumRight += right[inputIdx] * impulseRight[k];
      }
    }

    wetLeft[n] = sumLeft;
    wetRight[n] = sumRight;
  }

  // Normalize wet signal to prevent clipping
  // Find max amplitude in wet signal
  let maxWet = 0;
  for (let i = 0; i < inputLength; i++) {
    maxWet = Math.max(maxWet, Math.abs(wetLeft[i]), Math.abs(wetRight[i]));
  }

  // Normalize if wet signal exceeds 1.0
  const wetNormalize = maxWet > 1.0 ? 1.0 / maxWet : 1.0;

  // Mix dry and wet signals
  for (let i = 0; i < inputLength; i++) {
    outputLeft[i] = dryMix * left[i] + wetMix * wetLeft[i] * wetNormalize;
    outputRight[i] = dryMix * right[i] + wetMix * wetRight[i] * wetNormalize;

    // Clamp to prevent any remaining clipping
    outputLeft[i] = Math.max(-1, Math.min(1, outputLeft[i]));
    outputRight[i] = Math.max(-1, Math.min(1, outputRight[i]));
  }

  return { left: outputLeft, right: outputRight };
}

/**
 * Parse WAV file buffer into audio samples and metadata.
 *
 * @param wavBuffer - WAV file data
 * @returns Parsed audio data
 */
function parseWav(wavBuffer: Buffer): {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  left: Float32Array;
  right: Float32Array;
} {
  // Verify RIFF header
  const riff = wavBuffer.toString('ascii', 0, 4);
  if (riff !== 'RIFF') {
    throw new Error('Invalid WAV file: missing RIFF header');
  }

  // Verify WAVE format
  const wave = wavBuffer.toString('ascii', 8, 12);
  if (wave !== 'WAVE') {
    throw new Error('Invalid WAV file: missing WAVE format');
  }

  // Parse fmt chunk
  const fmtChunkId = wavBuffer.toString('ascii', 12, 16);
  if (fmtChunkId !== 'fmt ') {
    throw new Error('Invalid WAV file: missing fmt chunk');
  }

  const audioFormat = wavBuffer.readUInt16LE(20);
  if (audioFormat !== 1) {
    throw new Error('Only PCM WAV format is supported');
  }

  const channels = wavBuffer.readUInt16LE(22);
  const sampleRate = wavBuffer.readUInt32LE(24);
  const bitsPerSample = wavBuffer.readUInt16LE(34);

  // Find data chunk (may not be immediately after fmt)
  let dataOffset = 36;
  while (dataOffset < wavBuffer.length - 8) {
    const chunkId = wavBuffer.toString('ascii', dataOffset, dataOffset + 4);
    const chunkSize = wavBuffer.readUInt32LE(dataOffset + 4);

    if (chunkId === 'data') {
      dataOffset += 8; // Skip chunk header
      break;
    }

    dataOffset += 8 + chunkSize;
  }

  // Calculate number of samples
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = wavBuffer.length - dataOffset;
  const numSamples = Math.floor(dataSize / (channels * bytesPerSample));

  // Parse audio samples to float arrays
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  let offset = dataOffset;
  for (let i = 0; i < numSamples; i++) {
    if (bitsPerSample === 16) {
      // 16-bit PCM
      left[i] = wavBuffer.readInt16LE(offset) / 32768;
      offset += 2;

      if (channels === 2) {
        right[i] = wavBuffer.readInt16LE(offset) / 32768;
        offset += 2;
      } else {
        right[i] = left[i]; // Mono: duplicate to right
      }
    } else if (bitsPerSample === 24) {
      // 24-bit PCM
      const sample =
        wavBuffer[offset] | (wavBuffer[offset + 1] << 8) | (wavBuffer[offset + 2] << 16);
      // Sign extend from 24-bit
      left[i] = (sample > 0x7fffff ? sample - 0x1000000 : sample) / 8388608;
      offset += 3;

      if (channels === 2) {
        const sampleR =
          wavBuffer[offset] | (wavBuffer[offset + 1] << 8) | (wavBuffer[offset + 2] << 16);
        right[i] = (sampleR > 0x7fffff ? sampleR - 0x1000000 : sampleR) / 8388608;
        offset += 3;
      } else {
        right[i] = left[i];
      }
    } else if (bitsPerSample === 32) {
      // 32-bit float (audio format 3) or 32-bit PCM
      // For simplicity, treat as 32-bit PCM
      left[i] = wavBuffer.readInt32LE(offset) / 2147483648;
      offset += 4;

      if (channels === 2) {
        right[i] = wavBuffer.readInt32LE(offset) / 2147483648;
        offset += 4;
      } else {
        right[i] = left[i];
      }
    } else {
      throw new Error(`Unsupported bit depth: ${bitsPerSample}`);
    }
  }

  return { sampleRate, channels, bitsPerSample, left, right };
}

/**
 * Encode audio samples back to WAV buffer.
 *
 * @param left - Left channel samples
 * @param right - Right channel samples
 * @param sampleRate - Sample rate in Hz
 * @returns WAV file as Buffer
 */
function encodeWav(left: Float32Array, right: Float32Array, sampleRate: number): Buffer {
  const channels = 2;
  const bytesPerSample = 2; // 16-bit PCM output
  const numSamples = left.length;
  const dataLength = numSamples * channels * bytesPerSample;
  const headerLength = 44;
  const fileLength = headerLength + dataLength;

  const buffer = Buffer.alloc(fileLength);
  let offset = 0;

  // RIFF header
  buffer.write('RIFF', offset);
  offset += 4;
  buffer.writeUInt32LE(fileLength - 8, offset);
  offset += 4;
  buffer.write('WAVE', offset);
  offset += 4;

  // fmt sub-chunk
  buffer.write('fmt ', offset);
  offset += 4;
  buffer.writeUInt32LE(16, offset);
  offset += 4; // Sub-chunk size (16 for PCM)
  buffer.writeUInt16LE(1, offset);
  offset += 2; // Audio format (1 = PCM)
  buffer.writeUInt16LE(channels, offset);
  offset += 2;
  buffer.writeUInt32LE(sampleRate, offset);
  offset += 4;
  buffer.writeUInt32LE(sampleRate * channels * bytesPerSample, offset);
  offset += 4; // Byte rate
  buffer.writeUInt16LE(channels * bytesPerSample, offset);
  offset += 2; // Block align
  buffer.writeUInt16LE(bytesPerSample * 8, offset);
  offset += 2; // Bits per sample

  // data sub-chunk
  buffer.write('data', offset);
  offset += 4;
  buffer.writeUInt32LE(dataLength, offset);
  offset += 4;

  // Interleave and convert float samples to 16-bit PCM
  for (let i = 0; i < numSamples; i++) {
    // Left channel
    const leftSample = Math.max(-1, Math.min(1, left[i]));
    buffer.writeInt16LE(Math.round(leftSample * 32767), offset);
    offset += 2;

    // Right channel
    const rightSample = Math.max(-1, Math.min(1, right[i]));
    buffer.writeInt16LE(Math.round(rightSample * 32767), offset);
    offset += 2;
  }

  return buffer;
}

/**
 * Apply reverb to a WAV buffer and return the processed WAV.
 * This is the main entry point for backend audio processing.
 *
 * @param wavBuffer - Input WAV file buffer
 * @param options - Reverb options (decay, wetMix, duration)
 * @returns Processed WAV buffer with reverb applied
 */
export async function applyReverbToWav(
  wavBuffer: Buffer,
  options: ReverbOptions = {}
): Promise<Buffer> {
  const { decay = DEFAULT_REVERB_DECAY, wetMix = DEFAULT_WET_MIX, duration = 2.0 } = options;

  // Parse input WAV
  const { sampleRate, left, right } = parseWav(wavBuffer);

  // Create impulse response
  const impulse = createReverbImpulse(sampleRate, duration, decay);

  // Extract stereo impulse channels
  const impulseLength = impulse.length / 2;
  const impulseLeft = new Float32Array(impulseLength);
  const impulseRight = new Float32Array(impulseLength);

  for (let i = 0; i < impulseLength; i++) {
    impulseLeft[i] = impulse[i * 2];
    impulseRight[i] = impulse[i * 2 + 1];
  }

  // Apply reverb
  const processed = applyReverb(left, right, impulseLeft, impulseRight, wetMix);

  // Encode back to WAV
  return encodeWav(processed.left, processed.right, sampleRate);
}
