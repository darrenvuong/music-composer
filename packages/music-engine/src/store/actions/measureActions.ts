import type { Measure } from 'types';
import type { CompositionState } from '../compositionStore';

/**
 * Creates measure add/remove actions.
 */
export function createMeasureActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  _get: () => CompositionState
) {
  return {
    addMeasure: (trackId: string, staveId: string, voiceId: string, measure: Measure) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;
              return {
                ...track,
                staves: track.staves.map((stave) =>
                  stave.id === staveId
                    ? {
                        ...stave,
                        voices: stave.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: [...voice.measures, measure],
                              }
                            : voice
                        ),
                      }
                    : stave
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    removeMeasure: (trackId: string, staveId: string, voiceId: string, measureId: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;
              return {
                ...track,
                staves: track.staves.map((stave) =>
                  stave.id === staveId
                    ? {
                        ...stave,
                        voices: stave.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: voice.measures.filter((m) => m.id !== measureId),
                              }
                            : voice
                        ),
                      }
                    : stave
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),
  };
}
