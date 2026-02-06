import { useCallback, useState, useEffect, useRef } from 'react';
import {
  serializeForClipboard,
  serializeMeasuresForClipboard,
  serializeDrumPatternForClipboard,
  copyToClipboard,
  pasteFromClipboard,
  prepareElementsForPaste,
  prepareMeasuresForPaste,
  prepareDrumPatternForPaste,
} from 'music-engine';
import type { MeasureElement, Measure, DrumPattern } from 'types';

/**
 * Hook for clipboard operations on music content.
 * Provides copy/paste functionality for elements, measures, and drum patterns.
 */
export function useClipboard() {
  // Track whether we have clipboard data (updated on focus)
  const [hasData, setHasData] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Check clipboard on window focus (clipboard might have changed externally)
  useEffect(() => {
    abortRef.current = new AbortController();

    const checkClipboard = async () => {
      try {
        const text = await navigator.clipboard.readText();
        setHasData(text.startsWith('MUSIC_COMPOSER_CLIPBOARD:'));
      } catch {
        setHasData(false);
      }
    };

    // Check on mount
    checkClipboard();

    // Check when window gains focus
    window.addEventListener('focus', checkClipboard, { signal: abortRef.current.signal });

    return () => {
      abortRef.current?.abort();
    };
  }, []);

  /**
   * Copy elements (notes, rests, chords, tuplets) to clipboard.
   */
  const copyElements = useCallback(async (elements: MeasureElement[]): Promise<boolean> => {
    if (elements.length === 0) return false;
    try {
      const data = serializeForClipboard(elements);
      await copyToClipboard(data);
      setHasData(true);
      return true;
    } catch (error) {
      console.error('Failed to copy elements:', error);
      return false;
    }
  }, []);

  /**
   * Copy complete measures to clipboard.
   */
  const copyMeasures = useCallback(async (measures: Measure[]): Promise<boolean> => {
    if (measures.length === 0) return false;
    try {
      const data = serializeMeasuresForClipboard(measures);
      await copyToClipboard(data);
      setHasData(true);
      return true;
    } catch (error) {
      console.error('Failed to copy measures:', error);
      return false;
    }
  }, []);

  /**
   * Copy a drum pattern to clipboard.
   */
  const copyDrumPattern = useCallback(async (pattern: DrumPattern): Promise<boolean> => {
    try {
      const data = serializeDrumPatternForClipboard(pattern);
      await copyToClipboard(data);
      setHasData(true);
      return true;
    } catch (error) {
      console.error('Failed to copy drum pattern:', error);
      return false;
    }
  }, []);

  /**
   * Paste from clipboard.
   * Returns the pasted data with regenerated IDs, or null if clipboard is empty/invalid.
   * Caller should handle the different types (elements, measures, drum-pattern).
   */
  const paste = useCallback(async (): Promise<{
    type: 'elements';
    elements: MeasureElement[];
  } | {
    type: 'measures';
    measures: Measure[];
    startNumber: number;
  } | {
    type: 'drum-pattern';
    pattern: DrumPattern;
  } | null> => {
    try {
      const data = await pasteFromClipboard();
      if (!data) return null;

      switch (data.type) {
        case 'elements':
          return {
            type: 'elements',
            elements: prepareElementsForPaste(data),
          };
        case 'measures':
          // Default start number is 1; caller can adjust based on paste position
          return {
            type: 'measures',
            measures: prepareMeasuresForPaste(data, 1),
            startNumber: 1,
          };
        case 'drum-pattern':
          return {
            type: 'drum-pattern',
            pattern: prepareDrumPatternForPaste(data),
          };
        default:
          return null;
      }
    } catch (error) {
      console.error('Failed to paste:', error);
      return null;
    }
  }, []);

  /**
   * Check if clipboard has music data without actually reading it.
   */
  const checkHasData = useCallback(async (): Promise<boolean> => {
    try {
      const text = await navigator.clipboard.readText();
      const has = text.startsWith('MUSIC_COMPOSER_CLIPBOARD:');
      setHasData(has);
      return has;
    } catch {
      setHasData(false);
      return false;
    }
  }, []);

  return {
    /** Whether clipboard currently has music data */
    hasData,
    /** Copy elements to clipboard */
    copyElements,
    /** Copy measures to clipboard */
    copyMeasures,
    /** Copy drum pattern to clipboard */
    copyDrumPattern,
    /** Paste from clipboard with ID regeneration */
    paste,
    /** Refresh hasData state */
    checkHasData,
  };
}
