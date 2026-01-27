declare module 'soundfont-player' {
  export interface Player {
    play(
      note: string | number,
      when?: number,
      options?: { gain?: number; duration?: number }
    ): { stop: () => void };
    stop(): void;
  }

  export interface InstrumentOptions {
    soundfont?: 'MusyngKite' | 'FluidR3_GM';
    format?: 'mp3' | 'ogg';
    destination?: AudioNode;
  }

  export function instrument(
    ac: AudioContext,
    name: string,
    options?: InstrumentOptions
  ): Promise<Player>;
}
