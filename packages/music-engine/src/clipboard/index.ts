/**
 * Clipboard utilities for copying and pasting music content.
 */
export {
  // Types
  type ClipboardData,
  type ClipboardElements,
  type ClipboardMeasures,
  type ClipboardDrumPattern,
  type ClipboardContentType,
  // Serialization
  serializeForClipboard,
  serializeMeasuresForClipboard,
  serializeDrumPatternForClipboard,
  // Clipboard operations
  copyToClipboard,
  pasteFromClipboard,
  // Paste preparation (ID regeneration)
  prepareElementsForPaste,
  prepareMeasuresForPaste,
  prepareDrumPatternForPaste,
  // Clipboard checks
  hasClipboardData,
  hasClipboardDrumPattern,
} from './clipboardUtils';
