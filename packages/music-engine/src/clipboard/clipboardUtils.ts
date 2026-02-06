import type { MeasureElement, NoteElement, Measure, DrumPattern } from 'types';

/**
 * Version identifier for clipboard data format.
 * Increment when making breaking changes to clipboard format.
 */
const CLIPBOARD_VERSION = 1;

/**
 * Clipboard data types for music content.
 */
export type ClipboardContentType = 'elements' | 'measures' | 'drum-pattern';

/**
 * Base interface for clipboard data with version and type.
 */
interface ClipboardBase {
  version: number;
  type: ClipboardContentType;
  timestamp: string;
}

/**
 * Clipboard data for note elements (notes, rests, chords, tuplets).
 */
export interface ClipboardElements extends ClipboardBase {
  type: 'elements';
  elements: MeasureElement[];
}

/**
 * Clipboard data for complete measures.
 */
export interface ClipboardMeasures extends ClipboardBase {
  type: 'measures';
  measures: Measure[];
}

/**
 * Clipboard data for drum patterns.
 */
export interface ClipboardDrumPattern extends ClipboardBase {
  type: 'drum-pattern';
  pattern: DrumPattern;
}

/**
 * Union of all valid clipboard data types.
 */
export type ClipboardData = ClipboardElements | ClipboardMeasures | ClipboardDrumPattern;

/**
 * Marker prefix for identifying music composer clipboard data.
 */
const CLIPBOARD_MARKER = 'MUSIC_COMPOSER_CLIPBOARD:';

/**
 * Serialize elements for clipboard storage.
 */
export function serializeForClipboard(elements: MeasureElement[]): ClipboardElements {
  return {
    version: CLIPBOARD_VERSION,
    type: 'elements',
    timestamp: new Date().toISOString(),
    elements: structuredClone(elements),
  };
}

/**
 * Serialize measures for clipboard storage.
 */
export function serializeMeasuresForClipboard(measures: Measure[]): ClipboardMeasures {
  return {
    version: CLIPBOARD_VERSION,
    type: 'measures',
    timestamp: new Date().toISOString(),
    measures: structuredClone(measures),
  };
}

/**
 * Serialize a drum pattern for clipboard storage.
 */
export function serializeDrumPatternForClipboard(pattern: DrumPattern): ClipboardDrumPattern {
  return {
    version: CLIPBOARD_VERSION,
    type: 'drum-pattern',
    timestamp: new Date().toISOString(),
    pattern: structuredClone(pattern),
  };
}

/**
 * Copy data to the system clipboard.
 * Wraps data with marker prefix for identification.
 */
export async function copyToClipboard(data: ClipboardData): Promise<void> {
  const serialized = CLIPBOARD_MARKER + JSON.stringify(data);
  await navigator.clipboard.writeText(serialized);
}

/**
 * Paste data from the system clipboard.
 * Returns null if clipboard doesn't contain valid music data.
 */
export async function pasteFromClipboard(): Promise<ClipboardData | null> {
  try {
    const text = await navigator.clipboard.readText();

    // Check for marker prefix
    if (!text.startsWith(CLIPBOARD_MARKER)) {
      return null;
    }

    const jsonStr = text.slice(CLIPBOARD_MARKER.length);
    const data = JSON.parse(jsonStr) as ClipboardData;

    // Validate version
    if (data.version !== CLIPBOARD_VERSION) {
      console.warn(`Clipboard version mismatch: expected ${CLIPBOARD_VERSION}, got ${data.version}`);
      // For now, still attempt to use the data
    }

    // Validate type
    if (!['elements', 'measures', 'drum-pattern'].includes(data.type)) {
      return null;
    }

    return data;
  } catch (error) {
    // Clipboard access failed or invalid JSON
    console.warn('Failed to read from clipboard:', error);
    return null;
  }
}

/**
 * Simple ID generator for pasted elements.
 */
let pasteIdCounter = 0;
function generatePasteId(prefix: string): string {
  pasteIdCounter++;
  return `${prefix}-paste-${Date.now()}-${pasteIdCounter}`;
}

/**
 * Generate new IDs for note elements (recursive for tuplets).
 */
function regenerateElementIds(element: MeasureElement): MeasureElement {
  if (element.type === 'tuplet') {
    return {
      ...element,
      id: generatePasteId('tuplet'),
      elements: element.elements.map((el) => regenerateNoteElementIds(el)),
    };
  }
  return regenerateNoteElementIds(element);
}

/**
 * Generate new IDs for note elements (note, rest, chord).
 */
function regenerateNoteElementIds(element: NoteElement): NoteElement {
  return {
    ...element,
    id: generatePasteId(element.type),
  };
}

/**
 * Generate new IDs for measure and its elements.
 */
function regenerateMeasureIds(measure: Measure, newNumber: number): Measure {
  return {
    ...measure,
    id: generatePasteId('measure'),
    number: newNumber,
    elements: measure.elements.map(regenerateElementIds),
  };
}

/**
 * Prepare pasted elements with new unique IDs.
 * This prevents ID collisions when pasting into the same composition.
 */
export function prepareElementsForPaste(data: ClipboardElements): MeasureElement[] {
  return data.elements.map(regenerateElementIds);
}

/**
 * Prepare pasted measures with new unique IDs.
 * Renumbers measures starting from the given start number.
 */
export function prepareMeasuresForPaste(data: ClipboardMeasures, startNumber: number): Measure[] {
  return data.measures.map((measure, index) =>
    regenerateMeasureIds(measure, startNumber + index)
  );
}

/**
 * Prepare pasted drum pattern with new unique ID and name suffix.
 */
export function prepareDrumPatternForPaste(data: ClipboardDrumPattern): DrumPattern {
  return {
    ...data.pattern,
    id: generatePasteId('pattern'),
    name: `${data.pattern.name} (copy)`,
    // Deep clone the grid
    grid: structuredClone(data.pattern.grid),
  };
}

/**
 * Check if clipboard has any music data (async check).
 */
export async function hasClipboardData(): Promise<boolean> {
  try {
    const text = await navigator.clipboard.readText();
    return text.startsWith(CLIPBOARD_MARKER);
  } catch {
    return false;
  }
}

/**
 * Check if clipboard specifically has a drum pattern.
 */
export async function hasClipboardDrumPattern(): Promise<boolean> {
  const data = await pasteFromClipboard();
  return data?.type === 'drum-pattern';
}
