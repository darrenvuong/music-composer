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
