import {
  serializeForClipboard,
  serializeMeasuresForClipboard,
  serializeDrumPatternForClipboard,
  prepareElementsForPaste,
  prepareMeasuresForPaste,
  prepareDrumPatternForPaste,
  copyToClipboard,
  pasteFromClipboard,
  hasClipboardData,
  hasClipboardDrumPattern,
  type ClipboardElements,
  type ClipboardMeasures,
  type ClipboardDrumPattern,
} from '../clipboard/clipboardUtils';
import { createNote, createTuplet, createMeasure, pitch } from '../factories';
import type { DrumPattern, Measure, MeasureElement } from 'types';

const CLIPBOARD_MARKER = 'MUSIC_COMPOSER_CLIPBOARD:';

const buildPattern = (): DrumPattern => ({
  id: 'pattern-1',
  name: 'Original',
  stepsPerBar: 16,
  bars: 1,
  grid: { kick: { 0: 100, 4: 100 } },
  kitId: 'acoustic-kit',
});

describe('clipboardUtils — serialize', () => {
  it('serializeForClipboard wraps elements with version + type + timestamp', () => {
    const elements: MeasureElement[] = [createNote(pitch('C', 4))];
    const result = serializeForClipboard(elements);

    expect(result.version).toBe(1);
    expect(result.type).toBe('elements');
    expect(typeof result.timestamp).toBe('string');
    expect(result.elements).toEqual(elements);
  });

  it('serializeForClipboard deep-clones elements (mutation isolated)', () => {
    const note = createNote(pitch('C', 4));
    const result = serializeForClipboard([note]);

    note.pitch.octave = 7;
    expect((result.elements[0] as typeof note).pitch.octave).toBe(4);
  });

  it('serializeMeasuresForClipboard wraps measures', () => {
    const measure = createMeasure(1, [createNote(pitch('C', 4))]);
    const result = serializeMeasuresForClipboard([measure]);

    expect(result.type).toBe('measures');
    expect(result.measures).toEqual([measure]);
  });

  it('serializeDrumPatternForClipboard wraps a pattern and deep-clones it', () => {
    const pattern = buildPattern();
    const result = serializeDrumPatternForClipboard(pattern);

    expect(result.type).toBe('drum-pattern');
    expect(result.pattern).toEqual(pattern);

    pattern.grid.kick![0] = 0;
    expect(result.pattern.grid.kick![0]).toBe(100);
  });
});

describe('clipboardUtils — prepare for paste', () => {
  it('prepareElementsForPaste regenerates IDs (recurses into tuplets)', () => {
    const c4 = createNote(pitch('C', 4));
    const d4 = createNote(pitch('D', 4));
    const tuplet = createTuplet([c4, d4], { actual: 3, normal: 2 });
    const data: ClipboardElements = serializeForClipboard([c4, tuplet]);

    const pasted = prepareElementsForPaste(data);

    expect(pasted[0].id).not.toBe(c4.id);
    expect(pasted[1].id).not.toBe(tuplet.id);
    if (pasted[1].type !== 'tuplet') throw new Error('expected tuplet');
    expect(pasted[1].elements[0].id).not.toBe(c4.id);
    expect(pasted[1].elements[1].id).not.toBe(d4.id);
  });

  it('prepareMeasuresForPaste regenerates measure IDs and renumbers from startNumber', () => {
    const m1 = createMeasure(7, [createNote(pitch('C', 4))]);
    const m2 = createMeasure(8, [createNote(pitch('D', 4))]);
    const data: ClipboardMeasures = serializeMeasuresForClipboard([m1, m2]);

    const pasted = prepareMeasuresForPaste(data, 3);

    expect(pasted).toHaveLength(2);
    expect(pasted[0].number).toBe(3);
    expect(pasted[1].number).toBe(4);
    expect(pasted[0].id).not.toBe(m1.id);
    expect(pasted[1].id).not.toBe(m2.id);
  });

  it('prepareDrumPatternForPaste regenerates ID and appends "(copy)" to name', () => {
    const pattern = buildPattern();
    const data: ClipboardDrumPattern = serializeDrumPatternForClipboard(pattern);

    const pasted = prepareDrumPatternForPaste(data);

    expect(pasted.id).not.toBe(pattern.id);
    expect(pasted.name).toBe('Original (copy)');
    expect(pasted.grid).toEqual(pattern.grid);
    expect(pasted.grid).not.toBe(pattern.grid);
  });
});

describe('clipboardUtils — system clipboard interop', () => {
  let clipboardText = '';
  const originalClipboard = (globalThis as { navigator?: Navigator }).navigator?.clipboard;

  beforeEach(() => {
    clipboardText = '';
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        ...((globalThis as { navigator?: Navigator }).navigator ?? {}),
        clipboard: {
          writeText: (text: string) => {
            clipboardText = text;
            return Promise.resolve();
          },
          readText: () => Promise.resolve(clipboardText),
        },
      },
      configurable: true,
    });
  });

  afterAll(() => {
    if (originalClipboard) {
      Object.defineProperty(globalThis, 'navigator', {
        value: { clipboard: originalClipboard },
        configurable: true,
      });
    }
  });

  it('copyToClipboard prefixes the marker so foreign text is ignored on paste', async () => {
    const data = serializeForClipboard([createNote(pitch('C', 4))]);
    await copyToClipboard(data);
    expect(clipboardText.startsWith(CLIPBOARD_MARKER)).toBe(true);
  });

  it('pasteFromClipboard round-trips a copied payload', async () => {
    const data = serializeForClipboard([createNote(pitch('C', 4))]);
    await copyToClipboard(data);
    const pasted = await pasteFromClipboard();
    expect(pasted?.type).toBe('elements');
    expect((pasted as ClipboardElements).elements).toHaveLength(1);
  });

  it('pasteFromClipboard returns null when text lacks the marker', async () => {
    clipboardText = 'just some text the user copied from a web page';
    expect(await pasteFromClipboard()).toBeNull();
  });

  it('pasteFromClipboard returns null when type is unknown', async () => {
    clipboardText = CLIPBOARD_MARKER + JSON.stringify({
      version: 1,
      type: 'something-else',
      timestamp: new Date().toISOString(),
    });
    expect(await pasteFromClipboard()).toBeNull();
  });

  it('hasClipboardData distinguishes our payloads from foreign text', async () => {
    clipboardText = 'foreign';
    expect(await hasClipboardData()).toBe(false);

    await copyToClipboard(serializeForClipboard([createNote(pitch('C', 4))]));
    expect(await hasClipboardData()).toBe(true);
  });

  it('hasClipboardDrumPattern returns true only for drum-pattern payloads', async () => {
    await copyToClipboard(serializeForClipboard([createNote(pitch('C', 4))]));
    expect(await hasClipboardDrumPattern()).toBe(false);

    await copyToClipboard(serializeDrumPatternForClipboard(buildPattern()));
    expect(await hasClipboardDrumPattern()).toBe(true);
  });
});
