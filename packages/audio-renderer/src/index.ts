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
  type ReverbOptions,
} from './reverb';

// Audio tuning config
export {
  REVERB_DECAY,
  REVERB_WET_MIX,
  DEFAULT_VELOCITY,
  DEFAULT_VELOCITY_CURVE,
  PEAK_NORMALIZE_TARGET_DB,
  BACKEND_INSTRUMENT_GAIN,
  getBackendInstrumentGain,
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

// Note: velocity curve utilities live in audio-bridge (their canonical home)
// Import directly from 'audio-bridge' if needed.
