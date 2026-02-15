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
    addMeasure: (trackId: string, partId: string, voiceId: string, measure: Measure) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;

              // Try staves first - check if partId matches a stave ID
              const staveMatch = track.staves?.find((s) => s.id === partId);
              if (staveMatch) {
                return {
                  ...track,
                  staves: track.staves!.map((stave) =>
                    stave.id === partId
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
              }

              // Fall back to parts structure (legacy or explicit part ID)
              return {
                ...track,
                parts: track.parts.map((part) =>
                  part.id === partId
                    ? {
                        ...part,
                        voices: part.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: [...voice.measures, measure],
                              }
                            : voice
                        ),
                      }
                    : part
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),

    removeMeasure: (trackId: string, partId: string, voiceId: string, measureId: string) =>
      set((state) => {
        if (!state.composition) return state;
        return {
          composition: {
            ...state.composition,
            tracks: state.composition.tracks.map((track) => {
              if (track.id !== trackId) return track;

              // Try staves first - check if partId matches a stave ID
              const staveMatch = track.staves?.find((s) => s.id === partId);
              if (staveMatch) {
                return {
                  ...track,
                  staves: track.staves!.map((stave) =>
                    stave.id === partId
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
              }

              // Fall back to parts structure (legacy or explicit part ID)
              return {
                ...track,
                parts: track.parts.map((part) =>
                  part.id === partId
                    ? {
                        ...part,
                        voices: part.voices.map((voice) =>
                          voice.id === voiceId
                            ? {
                                ...voice,
                                measures: voice.measures.filter((m) => m.id !== measureId),
                              }
                            : voice
                        ),
                      }
                    : part
                ),
              };
            }),
            updatedAt: new Date().toISOString(),
          },
        };
      }),
  };
}
