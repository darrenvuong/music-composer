/**
 * Radix-2 Cooley-Tukey FFT implementation for spectral analysis.
 *
 * Pure TypeScript -- no external dependencies. Designed for audio
 * metrics computation (spectral centroid, rolloff, onset detection).
 */

/**
 * Compute the FFT of a real-valued signal.
 * Input length must be a power of 2. Use zeroPadToPowerOf2 if needed.
 * Returns complex output as [real, imag] arrays of length N.
 */
export function fft(signal: Float64Array): [Float64Array, Float64Array] {
  const N = signal.length;

  if (N === 0) {
    return [new Float64Array(0), new Float64Array(0)];
  }

  if ((N & (N - 1)) !== 0) {
    throw new Error(`FFT input length must be a power of 2, got ${N}`);
  }

  // Convert real input to complex (imag = 0)
  const real = new Float64Array(N);
  const imag = new Float64Array(N);
  real.set(signal);

  fftInPlace(real, imag, N);

  return [real, imag];
}

/**
 * In-place iterative FFT using bit-reversal permutation and butterfly operations.
 * More efficient than the recursive approach for large arrays.
 */
function fftInPlace(real: Float64Array, imag: Float64Array, N: number): void {
  if (N <= 1) return;

  // Bit-reversal permutation
  const logN = Math.log2(N);
  for (let i = 0; i < N; i++) {
    const j = bitReverse(i, logN);
    if (j > i) {
      // Swap real parts
      const tmpR = real[i];
      real[i] = real[j];
      real[j] = tmpR;
      // Swap imag parts
      const tmpI = imag[i];
      imag[i] = imag[j];
      imag[j] = tmpI;
    }
  }

  // Butterfly operations
  for (let size = 2; size <= N; size *= 2) {
    const halfSize = size / 2;
    const angle = -2 * Math.PI / size;

    for (let i = 0; i < N; i += size) {
      for (let k = 0; k < halfSize; k++) {
        const twiddleReal = Math.cos(angle * k);
        const twiddleImag = Math.sin(angle * k);

        const evenIdx = i + k;
        const oddIdx = i + k + halfSize;

        // Complex multiplication: twiddle * odd
        const tR = twiddleReal * real[oddIdx] - twiddleImag * imag[oddIdx];
        const tI = twiddleReal * imag[oddIdx] + twiddleImag * real[oddIdx];

        // Butterfly
        real[oddIdx] = real[evenIdx] - tR;
        imag[oddIdx] = imag[evenIdx] - tI;
        real[evenIdx] = real[evenIdx] + tR;
        imag[evenIdx] = imag[evenIdx] + tI;
      }
    }
  }
}

/**
 * Reverse the bits of a number for bit-reversal permutation.
 */
function bitReverse(x: number, numBits: number): number {
  let result = 0;
  for (let i = 0; i < numBits; i++) {
    result = (result << 1) | (x & 1);
    x >>= 1;
  }
  return result;
}

/**
 * Compute magnitude spectrum from FFT output.
 * Returns magnitudes for bins 0 to N/2 (positive frequencies only).
 */
export function magnitudeSpectrum(real: Float64Array, imag: Float64Array): Float64Array {
  const N = real.length;
  const halfN = Math.floor(N / 2) + 1;
  const magnitudes = new Float64Array(halfN);

  for (let k = 0; k < halfN; k++) {
    magnitudes[k] = Math.sqrt(real[k] * real[k] + imag[k] * imag[k]);
  }

  return magnitudes;
}

/**
 * Zero-pad a signal to the next power of 2.
 * If already a power of 2, returns a copy.
 */
export function zeroPadToPowerOf2(signal: Float64Array): Float64Array {
  const N = signal.length;

  if (N === 0) {
    return new Float64Array(1); // Minimum valid FFT size
  }

  if ((N & (N - 1)) === 0) {
    // Already a power of 2, return copy
    const result = new Float64Array(N);
    result.set(signal);
    return result;
  }

  // Find next power of 2
  let nextPow2 = 1;
  while (nextPow2 < N) {
    nextPow2 *= 2;
  }

  const padded = new Float64Array(nextPow2);
  padded.set(signal);
  return padded;
}
