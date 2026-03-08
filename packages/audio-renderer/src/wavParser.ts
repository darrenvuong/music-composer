/**
 * WAV file parser that extracts PCM float samples from a Node.js Buffer.
 *
 * Supports 16-bit PCM, 24-bit PCM, and 32-bit IEEE float formats.
 * No external dependencies -- reads RIFF/WAVE headers and sample data directly.
 */

export interface WavData {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  /** Total number of sample frames (samples per channel) */
  numFrames: number;
  /** Duration in seconds */
  durationSec: number;
  /** Interleaved PCM samples normalized to -1.0 to 1.0 range */
  samples: Float64Array;
  /** Per-channel samples (for stereo analysis) */
  channels: Float64Array[];
}

/**
 * Parse a WAV file buffer and extract PCM samples as Float64Array.
 * Samples are normalized to the [-1.0, 1.0] range.
 *
 * @throws Error if the buffer is not a valid WAV file or uses an unsupported format.
 */
export function parseWav(buffer: Buffer): WavData {
  if (buffer.length < 44) {
    throw new Error('WAV file too short: minimum 44 bytes for header');
  }

  // Verify RIFF header
  const riffMagic = buffer.toString('ascii', 0, 4);
  if (riffMagic !== 'RIFF') {
    throw new Error(`Invalid WAV file: expected "RIFF" magic, got "${riffMagic}"`);
  }

  const waveMagic = buffer.toString('ascii', 8, 12);
  if (waveMagic !== 'WAVE') {
    throw new Error(`Invalid WAV file: expected "WAVE" format, got "${waveMagic}"`);
  }

  // Find "fmt " subchunk
  const fmtOffset = findSubchunk(buffer, 'fmt ');
  if (fmtOffset === -1) {
    throw new Error('Invalid WAV file: "fmt " subchunk not found');
  }

  const fmtSize = buffer.readUInt32LE(fmtOffset + 4);
  let audioFormat = buffer.readUInt16LE(fmtOffset + 8);
  const numChannels = buffer.readUInt16LE(fmtOffset + 10);
  const sampleRate = buffer.readUInt32LE(fmtOffset + 12);
  // byteRate at fmtOffset + 16 (unused)
  // blockAlign at fmtOffset + 20 (unused)
  const bitsPerSample = buffer.readUInt16LE(fmtOffset + 22);

  // WAVE_FORMAT_EXTENSIBLE (0xFFFE = 65534): the real format is in the SubFormat GUID.
  // Layout after basic fmt fields: cbSize(2) + validBits(2) + channelMask(4) + SubFormat(16).
  // The first 2 bytes of SubFormat are the actual format code (1=PCM, 3=float).
  if (audioFormat === 0xFFFE && fmtSize >= 40) {
    audioFormat = buffer.readUInt16LE(fmtOffset + 32);
  }

  // Validate audio format: 1 = PCM, 3 = IEEE float
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new Error(
      `Unsupported WAV audio format: ${audioFormat} (only PCM=1 and IEEE float=3 are supported)`
    );
  }

  if (audioFormat === 3 && bitsPerSample !== 32) {
    throw new Error(
      `Unsupported IEEE float bit depth: ${bitsPerSample} (only 32-bit float supported)`
    );
  }

  if (audioFormat === 1 && bitsPerSample !== 16 && bitsPerSample !== 24) {
    throw new Error(
      `Unsupported PCM bit depth: ${bitsPerSample} (only 16-bit and 24-bit PCM supported)`
    );
  }

  // Find "data" subchunk
  const dataOffset = findSubchunk(buffer, 'data');
  if (dataOffset === -1) {
    throw new Error('Invalid WAV file: "data" subchunk not found');
  }

  const dataSize = buffer.readUInt32LE(dataOffset + 4);
  const dataStart = dataOffset + 8;
  const bytesPerSample = bitsPerSample / 8;
  const totalSamples = Math.floor(dataSize / bytesPerSample);
  const numFrames = Math.floor(totalSamples / numChannels);

  // Read and normalize samples to Float64Array [-1.0, 1.0]
  const samples = new Float64Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const offset = dataStart + i * bytesPerSample;

    if (offset + bytesPerSample > buffer.length) {
      break; // Truncated data
    }

    if (audioFormat === 1 && bitsPerSample === 16) {
      samples[i] = buffer.readInt16LE(offset) / 32768;
    } else if (audioFormat === 1 && bitsPerSample === 24) {
      // 24-bit PCM: read 3 bytes little-endian, sign-extend to 32-bit
      const lo = buffer.readUInt8(offset);
      const mid = buffer.readUInt8(offset + 1);
      const hi = buffer.readInt8(offset + 2); // signed for sign extension
      const intVal = (hi << 16) | (mid << 8) | lo;
      samples[i] = intVal / 8388608;
    } else if (audioFormat === 3 && bitsPerSample === 32) {
      samples[i] = buffer.readFloatLE(offset);
    }
  }

  // De-interleave into per-channel arrays
  const channels: Float64Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    const channelSamples = new Float64Array(numFrames);
    for (let frame = 0; frame < numFrames; frame++) {
      channelSamples[frame] = samples[frame * numChannels + ch];
    }
    channels.push(channelSamples);
  }

  const durationSec = numFrames / sampleRate;

  return {
    sampleRate,
    numChannels,
    bitsPerSample,
    numFrames,
    durationSec,
    samples,
    channels,
  };
}

/**
 * Find a subchunk by its 4-character ID within a WAV file buffer.
 * Returns the offset of the subchunk ID (not the data), or -1 if not found.
 */
function findSubchunk(buffer: Buffer, chunkId: string): number {
  // Start searching after the main RIFF header (12 bytes)
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);

    if (id === chunkId) {
      return offset;
    }

    // Move to next subchunk (header is 8 bytes + data size)
    offset += 8 + size;

    // Ensure word alignment (WAV spec requires chunks to be word-aligned)
    if (offset % 2 !== 0) {
      offset += 1;
    }
  }

  return -1;
}
