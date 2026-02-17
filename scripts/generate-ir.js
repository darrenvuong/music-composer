#!/usr/bin/env node
/**
 * Generate a high-quality room impulse response WAV file.
 *
 * Produces a stereo 44100Hz ~2-second IR with:
 *   - Early reflections: discrete impulses at realistic wall-reflection delays
 *   - Late diffuse tail: exponentially decaying noise starting ~80ms
 *   - Stereo decorrelation: independent noise per channel
 *
 * Output: packages/audio-bridge/assets/room-ir.wav (16-bit PCM)
 */

const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 44100;
const DURATION = 2.0; // seconds
const NUM_CHANNELS = 2;
const BITS_PER_SAMPLE = 16;
const LENGTH = Math.ceil(SAMPLE_RATE * DURATION);

/**
 * Seed-based pseudo-random number generator (Mulberry32).
 * Gives reproducible noise per channel.
 */
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Early reflections: discrete impulses simulating wall/ceiling bounces.
 * Each reflection has a delay (ms), amplitude, and a slight stereo offset.
 */
const EARLY_REFLECTIONS = [
  { delayMs: 5, ampL: 0.45, ampR: 0.40 },
  { delayMs: 8, ampL: 0.20, ampR: 0.30 },
  { delayMs: 12, ampL: 0.35, ampR: 0.32 },
  { delayMs: 18, ampL: 0.15, ampR: 0.22 },
  { delayMs: 20, ampL: 0.28, ampR: 0.25 },
  { delayMs: 27, ampL: 0.12, ampR: 0.18 },
  { delayMs: 35, ampL: 0.18, ampR: 0.14 },
  { delayMs: 42, ampL: 0.08, ampR: 0.12 },
  { delayMs: 50, ampL: 0.10, ampR: 0.08 },
  { delayMs: 63, ampL: 0.06, ampR: 0.09 },
];

function generateChannel(rng) {
  const data = new Float32Array(LENGTH);

  // 1. Direct sound impulse at sample 0
  data[0] = 0.7;

  // 2. Early reflections
  for (const ref of EARLY_REFLECTIONS) {
    const sampleIdx = Math.round((ref.delayMs / 1000) * SAMPLE_RATE);
    // Spread over a few samples for a smoother impulse
    if (sampleIdx < LENGTH) {
      data[sampleIdx] += rng === 'L' ? ref.ampL : ref.ampR;
    }
  }

  // 3. Late diffuse tail: exponentially decaying noise starting at ~80ms
  const tailStart = Math.round(0.08 * SAMPLE_RATE);
  const decayRate = 3.0; // higher = faster decay

  for (let i = tailStart; i < LENGTH; i++) {
    const t = (i - tailStart) / SAMPLE_RATE;
    const envelope = Math.exp(-t * decayRate);
    // Below audible threshold, stop generating
    if (envelope < 0.0001) break;
    data[i] += (rng() * 2 - 1) * envelope * 0.35;
  }

  return data;
}

function floatToInt16(value) {
  const clamped = Math.max(-1, Math.min(1, value));
  return clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
}

function writeWav(leftData, rightData, filePath) {
  const numSamples = leftData.length;
  const byteRate = SAMPLE_RATE * NUM_CHANNELS * (BITS_PER_SAMPLE / 8);
  const blockAlign = NUM_CHANNELS * (BITS_PER_SAMPLE / 8);
  const dataSize = numSamples * NUM_CHANNELS * (BITS_PER_SAMPLE / 8);
  const fileSize = 44 + dataSize;

  const buffer = Buffer.alloc(fileSize);
  let offset = 0;

  // RIFF header
  buffer.write('RIFF', offset); offset += 4;
  buffer.writeUInt32LE(fileSize - 8, offset); offset += 4;
  buffer.write('WAVE', offset); offset += 4;

  // fmt sub-chunk
  buffer.write('fmt ', offset); offset += 4;
  buffer.writeUInt32LE(16, offset); offset += 4; // PCM
  buffer.writeUInt16LE(1, offset); offset += 2;  // PCM format
  buffer.writeUInt16LE(NUM_CHANNELS, offset); offset += 2;
  buffer.writeUInt32LE(SAMPLE_RATE, offset); offset += 4;
  buffer.writeUInt32LE(byteRate, offset); offset += 4;
  buffer.writeUInt16LE(blockAlign, offset); offset += 2;
  buffer.writeUInt16LE(BITS_PER_SAMPLE, offset); offset += 2;

  // data sub-chunk
  buffer.write('data', offset); offset += 4;
  buffer.writeUInt32LE(dataSize, offset); offset += 4;

  // Interleaved sample data
  for (let i = 0; i < numSamples; i++) {
    const left = Math.round(floatToInt16(leftData[i]));
    const right = Math.round(floatToInt16(rightData[i]));
    buffer.writeInt16LE(left, offset); offset += 2;
    buffer.writeInt16LE(right, offset); offset += 2;
  }

  // Ensure output directory exists
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filePath, buffer);
  return fileSize;
}

// Generate with different seeds for L/R decorrelation
const rngL = mulberry32(42);
const rngR = mulberry32(137);

// For early reflections we pass channel identifier, for tail we pass the rng function
const leftChannel = new Float32Array(LENGTH);
const rightChannel = new Float32Array(LENGTH);

// Direct sound
leftChannel[0] = 0.7;
rightChannel[0] = 0.7;

// Early reflections
for (const ref of EARLY_REFLECTIONS) {
  const sampleIdx = Math.round((ref.delayMs / 1000) * SAMPLE_RATE);
  if (sampleIdx < LENGTH) {
    leftChannel[sampleIdx] += ref.ampL;
    rightChannel[sampleIdx] += ref.ampR;
  }
}

// Late diffuse tail
const tailStart = Math.round(0.08 * SAMPLE_RATE);
const decayRate = 3.0;

for (let i = tailStart; i < LENGTH; i++) {
  const t = (i - tailStart) / SAMPLE_RATE;
  const envelope = Math.exp(-t * decayRate);
  if (envelope < 0.0001) break;
  leftChannel[i] += (rngL() * 2 - 1) * envelope * 0.35;
  rightChannel[i] += (rngR() * 2 - 1) * envelope * 0.35;
}

const outPath = path.resolve(__dirname, '../packages/audio-bridge/assets/room-ir.wav');
const fileSize = writeWav(leftChannel, rightChannel, outPath);

console.log(`Generated IR: ${outPath}`);
console.log(`  Sample rate: ${SAMPLE_RATE} Hz`);
console.log(`  Duration: ${DURATION} s`);
console.log(`  Channels: ${NUM_CHANNELS} (stereo)`);
console.log(`  Bit depth: ${BITS_PER_SAMPLE}`);
console.log(`  File size: ${(fileSize / 1024).toFixed(1)} KB`);
