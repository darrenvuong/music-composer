import { useCompositionStore } from './compositionStore';
import { DEFAULT_TEMPO } from '../constants';

/**
 * Atomic selectors - only re-render when specific value changes.
 * This prevents unnecessary re-renders in components that only care about one property.
 */

export const useCompositionTitle = () =>
  useCompositionStore((state) => state.composition?.title ?? 'Untitled');

export const useTempo = () => useCompositionStore((state) => state.composition?.tempo ?? DEFAULT_TEMPO);

export const useTimeSignature = () =>
  useCompositionStore(
    (state) => state.composition?.timeSignature ?? { numerator: 4, denominator: 4 }
  );

export const useKeySignature = () =>
  useCompositionStore(
    (state) => state.composition?.keySignature ?? { fifths: 0, mode: 'major' as const }
  );

export const useIsHydrated = () => useCompositionStore((state) => state.isHydrated);

export const useTrackCount = () =>
  useCompositionStore((state) => state.composition?.tracks.length ?? 0);

/**
 * Selector for a specific measure.
 * Prevents re-render when other measures change.
 */
export const useMeasure = (trackId: string, partId: string, voiceId: string, measureId: string) =>
  useCompositionStore(
    (state) =>
      state.composition?.tracks
        .find((t) => t.id === trackId)
        ?.parts.find((p) => p.id === partId)
        ?.voices.find((v) => v.id === voiceId)
        ?.measures.find((m) => m.id === measureId) ?? null
  );

/**
 * Selector for all measures in a voice.
 */
export const useVoiceMeasures = (trackId: string, partId: string, voiceId: string) =>
  useCompositionStore(
    (state) =>
      state.composition?.tracks
        .find((t) => t.id === trackId)
        ?.parts.find((p) => p.id === partId)
        ?.voices.find((v) => v.id === voiceId)?.measures ?? []
  );
