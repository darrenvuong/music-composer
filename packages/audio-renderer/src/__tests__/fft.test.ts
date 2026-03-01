import { fft, magnitudeSpectrum, zeroPadToPowerOf2 } from '../fft';

describe('FFT', () => {
  describe('fft()', () => {
    it('DC signal returns energy in bin 0 only', () => {
      // All-ones signal: DC component = N, all other bins = 0
      const N = 64;
      const signal = new Float64Array(N).fill(1.0);
      const [real, imag] = fft(signal);
      const mags = magnitudeSpectrum(real, imag);

      // Bin 0 should have magnitude N (sum of all ones)
      expect(mags[0]).toBeCloseTo(N, 1);

      // All other bins should be ~0
      for (let k = 1; k < mags.length; k++) {
        expect(mags[k]).toBeCloseTo(0, 5);
      }
    });

    it('pure sine wave detected at correct frequency', () => {
      // 440 Hz sine at 44100 Hz sample rate, 1024 samples
      const N = 1024;
      const sampleRate = 44100;
      const freq = 440;
      const signal = new Float64Array(N);

      for (let i = 0; i < N; i++) {
        signal[i] = Math.sin(2 * Math.PI * freq * i / sampleRate);
      }

      const [real, imag] = fft(signal);
      const mags = magnitudeSpectrum(real, imag);

      // Expected bin: freq * N / sampleRate = 440 * 1024 / 44100 ~= 10.2
      const expectedBin = Math.round(freq * N / sampleRate);

      // Find the peak bin (excluding DC)
      let peakBin = 1;
      let peakMag = 0;
      for (let k = 1; k < mags.length; k++) {
        if (mags[k] > peakMag) {
          peakMag = mags[k];
          peakBin = k;
        }
      }

      expect(peakBin).toBe(expectedBin);
    });

    it('two-frequency signal shows both peaks', () => {
      const N = 1024;
      const sampleRate = 44100;
      const freq1 = 440;
      const freq2 = 880;
      const signal = new Float64Array(N);

      for (let i = 0; i < N; i++) {
        signal[i] = Math.sin(2 * Math.PI * freq1 * i / sampleRate) +
                    Math.sin(2 * Math.PI * freq2 * i / sampleRate);
      }

      const [real, imag] = fft(signal);
      const mags = magnitudeSpectrum(real, imag);

      const expectedBin1 = Math.round(freq1 * N / sampleRate);
      const expectedBin2 = Math.round(freq2 * N / sampleRate);

      // Find top 2 peaks (excluding DC)
      const peaks: { bin: number; mag: number }[] = [];
      for (let k = 1; k < mags.length; k++) {
        peaks.push({ bin: k, mag: mags[k] });
      }
      peaks.sort((a, b) => b.mag - a.mag);

      const topBins = [peaks[0].bin, peaks[1].bin].sort((a, b) => a - b);
      expect(topBins).toEqual([expectedBin1, expectedBin2]);
    });

    it('zero-padding preserves frequency content', () => {
      // Generate 512-sample 440 Hz sine, pad to 1024
      const origN = 512;
      const sampleRate = 44100;
      const freq = 440;
      const signal = new Float64Array(origN);

      for (let i = 0; i < origN; i++) {
        signal[i] = Math.sin(2 * Math.PI * freq * i / sampleRate);
      }

      const padded = zeroPadToPowerOf2(new Float64Array([...signal, ...new Float64Array(512)]));
      expect(padded.length).toBe(1024);

      const [real, imag] = fft(padded);
      const mags = magnitudeSpectrum(real, imag);

      // Find peak bin
      let peakBin = 1;
      let peakMag = 0;
      for (let k = 1; k < mags.length; k++) {
        if (mags[k] > peakMag) {
          peakMag = mags[k];
          peakBin = k;
        }
      }

      // Expected bin for padded (N=1024): 440 * 1024 / 44100 ~= 10.2 -> bin 10
      const expectedBin = Math.round(freq * 1024 / sampleRate);
      expect(peakBin).toBe(expectedBin);
    });

    it('Parseval\'s theorem: time-domain energy equals frequency-domain energy', () => {
      const N = 256;
      const signal = new Float64Array(N);

      // Random-ish signal
      for (let i = 0; i < N; i++) {
        signal[i] = Math.sin(2 * Math.PI * 3 * i / N) + 0.5 * Math.cos(2 * Math.PI * 7 * i / N);
      }

      // Time-domain energy: sum(x[n]^2)
      let timeDomainEnergy = 0;
      for (let i = 0; i < N; i++) {
        timeDomainEnergy += signal[i] * signal[i];
      }

      // Frequency-domain energy: (1/N) * sum(|X[k]|^2)
      const [real, imag] = fft(signal);
      let freqDomainEnergy = 0;
      for (let k = 0; k < N; k++) {
        freqDomainEnergy += real[k] * real[k] + imag[k] * imag[k];
      }
      freqDomainEnergy /= N;

      // Should be equal within floating point tolerance
      expect(freqDomainEnergy).toBeCloseTo(timeDomainEnergy, 5);
    });

    it('throws for non-power-of-2 input', () => {
      const signal = new Float64Array(100);
      expect(() => fft(signal)).toThrow('power of 2');
    });
  });

  describe('magnitudeSpectrum()', () => {
    it('returns N/2+1 bins', () => {
      const N = 64;
      const signal = new Float64Array(N).fill(0);
      const [real, imag] = fft(signal);
      const mags = magnitudeSpectrum(real, imag);
      expect(mags.length).toBe(N / 2 + 1);
    });
  });

  describe('zeroPadToPowerOf2()', () => {
    it('returns same length for power-of-2 input', () => {
      const signal = new Float64Array(64);
      const padded = zeroPadToPowerOf2(signal);
      expect(padded.length).toBe(64);
    });

    it('pads to next power of 2', () => {
      const signal = new Float64Array(100);
      const padded = zeroPadToPowerOf2(signal);
      expect(padded.length).toBe(128);
    });

    it('preserves original values', () => {
      const signal = new Float64Array([1, 2, 3, 4, 5]);
      const padded = zeroPadToPowerOf2(signal);
      expect(padded.length).toBe(8);
      expect(padded[0]).toBe(1);
      expect(padded[4]).toBe(5);
      expect(padded[5]).toBe(0);
    });

    it('handles empty input', () => {
      const signal = new Float64Array(0);
      const padded = zeroPadToPowerOf2(signal);
      expect(padded.length).toBe(1);
    });
  });
});
