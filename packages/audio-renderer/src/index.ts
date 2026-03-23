// Types
export type {
  AudioQuality,
  AudioFormat,
  RenderOptions,
  RenderResult,
} from './types';

export { QUALITY_SAMPLE_RATES, QUALITY_BITRATES } from './types';

// FluidSynth Renderer
export {
  initializeSynthesizer,
  isSynthesizerReady,
  renderMidiToWav,
  loadSoundfont,
} from './FluidSynthRenderer';

// Audio Converter (WAV to MP3)
export {
  convertWavToMp3,
  checkFfmpegInstalled,
  getFfmpegVersion,
  getBitrateForQuality,
  FFmpegNotFoundError,
} from './AudioConverter';

// Sfizz Renderer (high-quality SFZ support)
export {
  renderMidiWithSfizz,
  isSfizzAvailable,
  getSalamanderSfzPath,
  type SfizzRenderOptions,
} from './SfizzRenderer';

// Reverb processing
export {
  applyReverbToWav,
  peakNormalizeWav,
  lufsNormalizeWav,
  applyHighShelfToWav,
  type ReverbOptions,
} from './reverb';

// Audio tuning config
export {
  REVERB_DECAY,
  REVERB_WET_MIX,
  DEFAULT_VELOCITY,
  DEFAULT_VELOCITY_CURVE,
  RELEASE_TAIL_SECONDS,
  PEAK_NORMALIZE_TARGET_DB,
  BACKEND_INSTRUMENT_GAIN,
  getBackendInstrumentGain,
  STEREO_PAN_RANGE,
  PIANO_NOTE_LOW,
  PIANO_NOTE_HIGH,
  BACKEND_SOFT_PEDAL_GAIN,
  VOLUME_EXPRESSION_CURVE_POWER,
  REVERB_IR_SEED,
  LUFS_TARGET,
  HIGH_SHELF_GAIN_DB,
  HIGH_SHELF_FREQUENCY,
  FINAL_LOUDNESS_BOOST,
  HAIRPIN_INTERPOLATION_STEPS,
  HAIRPIN_CRESCENDO_MIN,
  HAIRPIN_CRESCENDO_MAX,
} from './audioConfig';

// Instrument mapping (backend SFZ paths)
export {
  getBackendInstrumentMapping,
  resolveInstrumentSfzPath,
  getRequiredLibraries,
  BACKEND_INSTRUMENT_MAP,
  type BackendInstrumentMapping,
} from './instrumentMapping';

// Stem mixing (multi-instrument backend rendering)
export {
  mixWavStems,
  applyGainToWav,
  type StemMixOptions,
} from './stemMixer';

// WAV parser (PCM sample extraction)
export {
  parseWav,
  type WavData,
} from './wavParser';

// FFT (spectral analysis)
export {
  fft,
  magnitudeSpectrum,
  zeroPadToPowerOf2,
} from './fft';

// Audio quality metrics
export {
  analyzeAudio,
  metricsToJson,
  FREQUENCY_BANDS,
  type AudioMetrics,
  type AudioMetricsOptions,
  type SilenceRegion,
  type FrequencyResponsePoint,
  type SpectralFluxPoint,
  type FrequencyBand,
} from './audioMetrics';

// LUFS measurement (ITU-R BS.1770-4)
export { computeIntegratedLufs } from './lufs';

// DSP utilities
export {
  biquadFilter,
  chainBiquadFilters,
  pearsonCorrelation,
  geometricMean,
  arithmeticMean,
  autocorrelation,
  detectPitchPeriod,
} from './dspUtils';

// Format normalization (any audio → WAV for analysis)
export { normalizeToWav, normalizeFileToWav } from './formatNormalizer';

// Post-render gain envelopes (CC7/CC11/soft pedal)
export {
  extractVolumeExpressionEnvelope,
  extractSoftPedalEnvelope,
  mergeGainEnvelopes,
  applyGainEnvelope,
  type GainEnvelopePoint,
} from './postRenderGain';

// Stereo positioning (pitch-based pan)
export {
  computeTrackAveragePan,
  applyStereoPanToWav,
  computeTimePanEnvelope,
  applyStereoPanEnvelope,
  type PanEnvelopePoint,
} from './stereoPan';

// Audio comparison framework (A/B analysis, regression checking)
export {
  compareMetrics,
  formatComparisonReport,
  formatComparisonJson,
  checkRegression,
  type ComparisonResult,
  type MetricDelta,
  type BandComparison,
  type FrequencyResponseDelta,
  type ComparisonSummary,
  type RegressionCheck,
  type ChangeDirection,
  type Severity,
} from './audioComparison';

// Note: velocity curve utilities live in audio-bridge (their canonical home)
// Import directly from 'audio-bridge' if needed.
