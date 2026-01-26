// Audio bridge - abstracts platform-specific audio implementations
// Will be expanded in Phase 5 (Audio Playback Engine)

export interface AudioPlayer {
  play(): Promise<void>;
  pause(): void;
  stop(): void;
}

export const AUDIO_BRIDGE_VERSION = '0.0.1';
