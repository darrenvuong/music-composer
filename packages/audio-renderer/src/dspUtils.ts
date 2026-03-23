/**
 * Shared DSP primitives for audio analysis.
 *
 * General-purpose utilities used across audioMetrics, lufs, and comparison modules.
 * Pure TypeScript — no external dependencies.
 */

/**
 * Apply a second-order IIR (biquad) filter to a signal.
 *
 * Transfer function: H(z) = (b0 + b1*z^-1 + b2*z^-2) / (1 + a1*z^-1 + a2*z^-2)
 *
 * Note: a0 is assumed to be 1.0 (coefficients should be pre-normalized).
 *
 * @param signal - Input signal
 * @param b - Numerator coefficients [b0, b1, b2]
 * @param a - Denominator coefficients [a1, a2] (a0=1 assumed)
 * @returns Filtered signal (new array)
 */
export function biquadFilter(
  signal: Float64Array,
  b: [number, number, number],
  a: [number, number],
): Float64Array {
  const output = new Float64Array(signal.length);
  let x1 = 0, x2 = 0; // input delay line
  let y1 = 0, y2 = 0; // output delay line

  for (let i = 0; i < signal.length; i++) {
    const x0 = signal[i];
    const y0 = b[0] * x0 + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    output[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }

  return output;
}

/**
 * Chain multiple biquad filters in series.
 */
export function chainBiquadFilters(
  signal: Float64Array,
  filters: { b: [number, number, number]; a: [number, number] }[],
): Float64Array {
  let result = signal;
  for (const f of filters) {
    result = biquadFilter(result, f.b, f.a);
  }
  return result;
}

/**
 * Pearson correlation coefficient between two equal-length signals.
 * Returns a value in [-1, 1]: 1 = identical, 0 = uncorrelated, -1 = inverted.
 */
export function pearsonCorrelation(x: Float64Array, y: Float64Array): number {
  const n = Math.min(x.length, y.length);
  if (n === 0) return 0;

  let sumX = 0, sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let covXY = 0, varX = 0, varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    covXY += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  const denom = Math.sqrt(varX * varY);
  if (denom === 0) return 0;

  return covXY / denom;
}

/**
 * Geometric mean of an array of non-negative values.
 * Uses log-sum to avoid overflow with large arrays.
 * Returns 0 if any value is 0.
 */
export function geometricMean(values: Float64Array | number[]): number {
  const n = values.length;
  if (n === 0) return 0;

  let logSum = 0;
  for (let i = 0; i < n; i++) {
    if (values[i] <= 0) return 0;
    logSum += Math.log(values[i]);
  }

  return Math.exp(logSum / n);
}

/**
 * Arithmetic mean of an array.
 */
export function arithmeticMean(values: Float64Array | number[]): number {
  const n = values.length;
  if (n === 0) return 0;

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += values[i];
  }
  return sum / n;
}

/**
 * Autocorrelation of a signal for lag values 0..maxLag.
 * Used for pitch detection (fundamental frequency estimation).
 */
export function autocorrelation(signal: Float64Array, maxLag: number): Float64Array {
  const result = new Float64Array(maxLag + 1);
  const n = signal.length;

  for (let lag = 0; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < n - lag; i++) {
      sum += signal[i] * signal[i + lag];
    }
    result[lag] = sum;
  }

  return result;
}

/**
 * Find the fundamental period via autocorrelation peak detection.
 * Returns the period in samples, or 0 if no clear pitch is found.
 *
 * @param signal - Input signal (should be a short windowed segment)
 * @param sampleRate - Sample rate in Hz
 * @param minFreq - Minimum detectable frequency (default 50 Hz)
 * @param maxFreq - Maximum detectable frequency (default 5000 Hz)
 */
export function detectPitchPeriod(
  signal: Float64Array,
  sampleRate: number,
  minFreq: number = 50,
  maxFreq: number = 5000,
): number {
  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.ceil(sampleRate / minFreq);
  const clampedMaxLag = Math.min(maxLag, Math.floor(signal.length / 2));

  if (minLag >= clampedMaxLag) return 0;

  const acf = autocorrelation(signal, clampedMaxLag);
  const acf0 = acf[0]; // energy at lag 0
  if (acf0 === 0) return 0;

  // Find the highest peak in the autocorrelation after the first valley
  let foundValley = false;
  let bestLag = 0;
  let bestVal = -Infinity;

  for (let lag = minLag; lag <= clampedMaxLag; lag++) {
    const normalized = acf[lag] / acf0;

    if (!foundValley && normalized < 0.5) {
      foundValley = true;
    }

    if (foundValley && normalized > bestVal) {
      bestVal = normalized;
      bestLag = lag;
    }
  }

  // Require a reasonably strong peak (> 0.3 of autocorrelation at lag 0)
  if (bestVal < 0.3) return 0;

  return bestLag;
}
