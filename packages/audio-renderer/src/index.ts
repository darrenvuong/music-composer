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
  applyReverb,
  applyReverbToWav,
  createReverbImpulse,
  DEFAULT_REVERB_DECAY,
  DEFAULT_WET_MIX,
  type ReverbOptions,
} from './reverb';

// Velocity curve utilities (canonical source: audio-bridge)
export {
  applyVelocityCurve,
  getVelocityCurve,
  setVelocityCurve,
} from 'audio-bridge';
export type { VelocityCurve } from 'audio-bridge';
