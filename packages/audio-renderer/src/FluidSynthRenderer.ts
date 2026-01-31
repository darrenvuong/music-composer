// Load libfluidsynth WASM module and set it globally (required for Node.js)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fluidModule = require('js-synthesizer/libfluidsynth');
// Set as global Module so js-synthesizer can find it
(globalThis as unknown as { Module: unknown }).Module = fluidModule;

import { Synthesizer, waitForReady } from 'js-synthesizer';
import * as fs from 'fs/promises';
import type { RenderOptions, RenderResult, AudioQuality } from './types';
import { QUALITY_SAMPLE_RATES } from './types';

// Singleton for initialized synthesizer module
let isModuleReady = false;

/**
 * Initialize the js-synthesizer WASM module
 * Must be called before any rendering operations
 */
export async function initializeSynthesizer(): Promise<void> {
  if (isModuleReady) return;

  await waitForReady();
  isModuleReady = true;
}

/**
 * Check if the synthesizer module is initialized
 */
export function isSynthesizerReady(): boolean {
  return isModuleReady;
}

/**
 * Get the sample rate for a given quality preset
 */
function getSampleRate(options: RenderOptions): number {
  if (options.sampleRate) {
    return options.sampleRate;
  }
  const quality: AudioQuality = options.quality || 'high';
  return QUALITY_SAMPLE_RATES[quality];
}

/**
 * Create a WAV file buffer from stereo audio samples
 *
 * @param left - Left channel samples (-1.0 to 1.0)
 * @param right - Right channel samples (-1.0 to 1.0)
 * @param sampleRate - Sample rate in Hz
 */
function createWavBuffer(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): Buffer {
  const channels = 2;
  const bytesPerSample = 2; // 16-bit PCM
  const numSamples = left.length;
  const dataLength = numSamples * channels * bytesPerSample;
  const headerLength = 44;
  const fileLength = headerLength + dataLength;

  const buffer = Buffer.alloc(fileLength);
  let offset = 0;

  // RIFF header
  buffer.write('RIFF', offset); offset += 4;
  buffer.writeUInt32LE(fileLength - 8, offset); offset += 4;
  buffer.write('WAVE', offset); offset += 4;

  // fmt sub-chunk
  buffer.write('fmt ', offset); offset += 4;
  buffer.writeUInt32LE(16, offset); offset += 4; // Sub-chunk size (16 for PCM)
  buffer.writeUInt16LE(1, offset); offset += 2; // Audio format (1 = PCM)
  buffer.writeUInt16LE(channels, offset); offset += 2;
  buffer.writeUInt32LE(sampleRate, offset); offset += 4;
  buffer.writeUInt32LE(sampleRate * channels * bytesPerSample, offset); offset += 4; // Byte rate
  buffer.writeUInt16LE(channels * bytesPerSample, offset); offset += 2; // Block align
  buffer.writeUInt16LE(bytesPerSample * 8, offset); offset += 2; // Bits per sample

  // data sub-chunk
  buffer.write('data', offset); offset += 4;
  buffer.writeUInt32LE(dataLength, offset); offset += 4;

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
 * Render MIDI data to WAV audio buffer using FluidSynth
 *
 * @param midiData - MIDI file data as Buffer
 * @param options - Rendering options
 * @returns Promise resolving to RenderResult with WAV buffer
 */
export async function renderMidiToWav(
  midiData: Buffer,
  options: RenderOptions = {}
): Promise<RenderResult> {
  // Ensure module is initialized
  await initializeSynthesizer();

  const sampleRate = getSampleRate(options);

  // Get soundfont path from options or environment
  const soundfontPath = options.soundfontPath || process.env.SOUNDFONT_PATH;
  if (!soundfontPath) {
    throw new Error(
      'Soundfont path not provided. Set SOUNDFONT_PATH environment variable or pass soundfontPath option.'
    );
  }

  // Create synthesizer instance
  const synth = new Synthesizer();
  synth.init(sampleRate);

  try {
    // Load soundfont
    const sfBuffer = await fs.readFile(soundfontPath);
    const sfArrayBuffer = sfBuffer.buffer.slice(
      sfBuffer.byteOffset,
      sfBuffer.byteOffset + sfBuffer.byteLength
    );
    await synth.loadSFont(sfArrayBuffer);

    // Load MIDI data into player
    const midiArrayBuffer = midiData.buffer.slice(
      midiData.byteOffset,
      midiData.byteOffset + midiData.byteLength
    ) as ArrayBuffer;
    await synth.addSMFDataToPlayer(midiArrayBuffer);

    // Start playback
    await synth.playPlayer();

    // Collect all rendered frames
    const allLeftFrames: Float32Array[] = [];
    const allRightFrames: Float32Array[] = [];
    let totalSamples = 0;

    // Render in chunks until player completes
    const chunkSize = sampleRate; // 1 second chunks (in samples)

    while (synth.isPlayerPlaying() || synth.isPlaying()) {
      // Create output buffers for this chunk
      const leftBuffer = new Float32Array(chunkSize);
      const rightBuffer = new Float32Array(chunkSize);

      // render() fills the provided buffers (stereo: [left, right])
      synth.render([leftBuffer, rightBuffer]);

      allLeftFrames.push(leftBuffer);
      allRightFrames.push(rightBuffer);
      totalSamples += chunkSize;
    }

    // Render one more chunk to catch any remaining audio
    const finalLeft = new Float32Array(chunkSize);
    const finalRight = new Float32Array(chunkSize);
    synth.render([finalLeft, finalRight]);
    allLeftFrames.push(finalLeft);
    allRightFrames.push(finalRight);
    totalSamples += chunkSize;

    // Combine all frames into single arrays
    const combinedLeft = new Float32Array(totalSamples);
    const combinedRight = new Float32Array(totalSamples);
    let offset = 0;
    for (let i = 0; i < allLeftFrames.length; i++) {
      combinedLeft.set(allLeftFrames[i], offset);
      combinedRight.set(allRightFrames[i], offset);
      offset += allLeftFrames[i].length;
    }

    // Create WAV buffer
    const wavBuffer = createWavBuffer(combinedLeft, combinedRight, sampleRate);

    // Calculate duration
    const durationSeconds = totalSamples / sampleRate;

    return {
      buffer: wavBuffer,
      format: 'wav',
      sampleRate,
      durationSeconds,
    };
  } finally {
    // Clean up synthesizer
    synth.close();
  }
}

/**
 * Load a soundfont file and return its buffer
 * Useful for pre-loading soundfonts
 */
export async function loadSoundfont(path: string): Promise<ArrayBuffer> {
  const buffer = await fs.readFile(path);
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  );
}
