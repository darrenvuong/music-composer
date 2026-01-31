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
