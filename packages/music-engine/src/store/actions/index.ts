/**
 * Composition actions split by domain.
 * Each file handles a specific concern for maintainability.
 */
import type { CompositionState } from '../compositionStore';
import { createElementActions } from './elementActions';
import { createMeasureActions } from './measureActions';
import { createHairpinActions } from './hairpinActions';
import { createSectionActions } from './sectionActions';
import { createArrangementActions } from './arrangementActions';

/**
 * Creates all composition data mutation actions by combining domain-specific creators.
 */
export function createCompositionActions(
  set: (fn: (state: CompositionState) => Partial<CompositionState>) => void,
  get: () => CompositionState
) {
  return {
    ...createElementActions(set, get),
    ...createMeasureActions(set, get),
    ...createHairpinActions(set, get),
    ...createSectionActions(set, get),
    ...createArrangementActions(set, get),
  };
}
