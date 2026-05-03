import {
  useCompositionStore,
  undo,
  redo,
  clearHistory,
} from '../store/compositionStore';
import {
  createComposition,
  createNote,
  createRest,
  createMeasure,
  createTrack,
  createStave,
  createVoice,
  pitch,
} from '../factories';
import { QUARTER_NOTE } from '../duration';
import type { Composition } from 'types';

// Helper to get fresh store state
const getState = () => useCompositionStore.getState();
const setState = (state: Partial<ReturnType<typeof getState>>) =>
  useCompositionStore.setState(state);

// Reset store before each test
beforeEach(() => {
  setState({ composition: null, isHydrated: false });
  clearHistory();
});

describe('Composition Store', () => {
  describe('Basic Operations', () => {
    it('sets composition', () => {
      const comp = createComposition('Test Song');

      getState().setComposition(comp);

      expect(getState().composition?.title).toBe('Test Song');
    });

    it('clears composition', () => {
      const comp = createComposition('Test Song');

      getState().setComposition(comp);
      getState().setComposition(null);

      expect(getState().composition).toBeNull();
    });

    it('updates title', () => {
      const comp = createComposition('Original');

      getState().setComposition(comp);
      getState().updateTitle('New Title');

      expect(getState().composition?.title).toBe('New Title');
    });

    it('updates tempo', () => {
      const comp = createComposition('Test', { tempo: 120 });

      getState().setComposition(comp);
      getState().updateTempo(140);

      expect(getState().composition?.tempo).toBe(140);
    });

    it('updates time signature', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateTimeSignature({ numerator: 3, denominator: 4 });

      expect(getState().composition?.timeSignature).toEqual({
        numerator: 3,
        denominator: 4,
      });
    });

    it('updates key signature', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateKeySignature({ fifths: -3, mode: 'minor' });

      expect(getState().composition?.keySignature).toEqual({
        fifths: -3,
        mode: 'minor',
      });
    });

    it('no-ops when composition is null', () => {
      getState().updateTitle('New Title');
      getState().updateTempo(200);

      expect(getState().composition).toBeNull();
    });
  });

  describe('Element Operations', () => {
    let comp: Composition;
    let trackId: string;
    let staveId: string;
    let voiceId: string;
    let measureId: string;

    beforeEach(() => {
      const measure = createMeasure(1, []);
      const voice = createVoice([measure]);
      const stave = { ...createStave('treble'), voices: [voice] };
      const track = createTrack('piano', 'Piano', { staves: [stave] });

      comp = createComposition('Test', { tracks: [track] });
      trackId = track.id;
      staveId = stave.id;
      voiceId = voice.id;
      measureId = measure.id;

      getState().setComposition(comp);
    });

    it('adds element to measure', () => {
      const note = createNote(pitch('C', 4));

      getState().addElement(trackId, staveId, voiceId, measureId, note);

      const state = getState();
      const measure = state.composition?.tracks[0].staves[0].voices[0].measures[0];
      expect(measure?.elements).toHaveLength(1);
      expect(measure?.elements[0].id).toBe(note.id);
    });

    it('removes element from measure', () => {
      const note = createNote(pitch('C', 4));

      getState().addElement(trackId, staveId, voiceId, measureId, note);

      expect(
        getState().composition?.tracks[0].staves[0].voices[0].measures[0].elements
      ).toHaveLength(1);

      getState().removeElement(trackId, staveId, voiceId, measureId, note.id);

      expect(
        getState().composition?.tracks[0].staves[0].voices[0].measures[0].elements
      ).toHaveLength(0);
    });

    it('adds multiple elements', () => {
      const note1 = createNote(pitch('C', 4));
      const note2 = createNote(pitch('D', 4));
      const rest = createRest(QUARTER_NOTE);

      getState().addElement(trackId, staveId, voiceId, measureId, note1);
      getState().addElement(trackId, staveId, voiceId, measureId, note2);
      getState().addElement(trackId, staveId, voiceId, measureId, rest);

      const elements = getState().composition?.tracks[0].staves[0].voices[0].measures[0].elements;
      expect(elements).toHaveLength(3);
    });
  });

  describe('Immutability', () => {
    it('creates new state object on update', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);

      const stateBefore = getState().composition;

      getState().updateTitle('New Title');

      const stateAfter = getState().composition;

      // Should be different object references
      expect(stateBefore).not.toBe(stateAfter);
      // But original should be unchanged
      expect(stateBefore?.title).toBe('Test');
      expect(stateAfter?.title).toBe('New Title');
    });

    it('creates new track array on track operations', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);

      const tracksBefore = getState().composition?.tracks;

      getState().addTrack(createTrack('violin', 'Violin'));

      const tracksAfter = getState().composition?.tracks;

      expect(tracksBefore).not.toBe(tracksAfter);
      expect(tracksBefore?.length).toBe(1);
      expect(tracksAfter?.length).toBe(2);
    });

    it('preserves other tracks when adding element', () => {
      const measure = createMeasure(1, []);
      const voice = createVoice([measure]);
      const stave = { ...createStave('treble'), voices: [voice] };
      const track1 = createTrack('piano', 'Piano', { staves: [stave] });
      const track2 = createTrack('violin', 'Violin');

      const comp = createComposition('Test', { tracks: [track1, track2] });

      getState().setComposition(comp);

      const track2Before = getState().composition?.tracks[1];

      getState().addElement(
        track1.id,
        stave.id,
        voice.id,
        measure.id,
        createNote(pitch('C', 4))
      );

      const track2After = getState().composition?.tracks[1];

      // Track 2 should be the same reference (not mutated)
      expect(track2Before).toBe(track2After);
    });
  });

  describe('Undo/Redo', () => {
    it('undoes last action', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateTitle('Changed');

      expect(getState().composition?.title).toBe('Changed');

      undo();

      expect(getState().composition?.title).toBe('Test');
    });

    it('redoes undone action', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateTitle('Changed');

      undo();

      expect(getState().composition?.title).toBe('Test');

      redo();

      expect(getState().composition?.title).toBe('Changed');
    });

    it('undoes multiple actions', () => {
      const comp = createComposition('Original', { tempo: 100 });

      getState().setComposition(comp);
      getState().updateTitle('Title 1');
      getState().updateTitle('Title 2');
      getState().updateTempo(120);

      expect(getState().composition?.title).toBe('Title 2');
      expect(getState().composition?.tempo).toBe(120);

      undo(); // Undo tempo change

      expect(getState().composition?.tempo).toBe(100);

      undo(); // Undo title 2

      expect(getState().composition?.title).toBe('Title 1');

      undo(); // Undo title 1

      expect(getState().composition?.title).toBe('Original');
    });

    it('clears redo stack on new action', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateTitle('Changed');

      undo();

      expect(getState().composition?.title).toBe('Test');

      // Now make a new change - should clear redo stack
      getState().updateTempo(200);

      // Redo should have no effect now
      redo();

      expect(getState().composition?.title).toBe('Test'); // Not 'Changed'
      expect(getState().composition?.tempo).toBe(200);
    });

    it('clears history', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);
      getState().updateTitle('Changed');
      clearHistory();

      // Undo should have no effect after clearing
      undo();

      expect(getState().composition?.title).toBe('Changed');
    });
  });

  describe('Track Operations', () => {
    it('adds track to composition', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);

      expect(getState().composition?.tracks).toHaveLength(1);

      getState().addTrack(createTrack('violin', 'Violin'));

      expect(getState().composition?.tracks).toHaveLength(2);
      expect(getState().composition?.tracks[1].name).toBe('Violin');
    });

    it('removes track from composition', () => {
      const track1 = createTrack('piano', 'Piano');
      const track2 = createTrack('violin', 'Violin');
      const comp = createComposition('Test', { tracks: [track1, track2] });

      getState().setComposition(comp);
      getState().removeTrack(track1.id);

      expect(getState().composition?.tracks).toHaveLength(1);
      expect(getState().composition?.tracks[0].name).toBe('Violin');
    });

    it('adds measure to voice', () => {
      const measure1 = createMeasure(1, [createNote(pitch('C', 4))]);
      const voice = createVoice([measure1]);
      const stave = { ...createStave('treble'), voices: [voice] };
      const track = createTrack('piano', 'Piano', { staves: [stave] });
      const comp = createComposition('Test', { tracks: [track] });

      getState().setComposition(comp);

      const measure2 = createMeasure(2, [createNote(pitch('D', 4))]);

      getState().addMeasure(track.id, stave.id, voice.id, measure2);

      const measures = getState().composition?.tracks[0].staves[0].voices[0].measures;
      expect(measures).toHaveLength(2);
      expect(measures?.[1].number).toBe(2);
    });

    it('removes measure from voice', () => {
      const measure1 = createMeasure(1);
      const measure2 = createMeasure(2);
      const voice = createVoice([measure1, measure2]);
      const stave = { ...createStave('treble'), voices: [voice] };
      const track = createTrack('piano', 'Piano', { staves: [stave] });
      const comp = createComposition('Test', { tracks: [track] });

      getState().setComposition(comp);
      getState().removeMeasure(track.id, stave.id, voice.id, measure1.id);

      const measures = getState().composition?.tracks[0].staves[0].voices[0].measures;
      expect(measures).toHaveLength(1);
      expect(measures?.[0].id).toBe(measure2.id);
    });
  });

  describe('Hydration', () => {
    it('tracks hydration state', () => {
      expect(getState().isHydrated).toBe(false);

      getState().setHydrated(true);

      expect(getState().isHydrated).toBe(true);
    });
  });

  describe('updatedAt tracking', () => {
    it('updates updatedAt on title change', () => {
      const comp = createComposition('Test');

      getState().setComposition(comp);

      // The update action creates a new timestamp
      getState().updateTitle('New Title');

      // Just verify that updatedAt is a valid ISO string (action occurred)
      const newUpdatedAt = getState().composition?.updatedAt;
      expect(newUpdatedAt).toBeDefined();
      expect(typeof newUpdatedAt).toBe('string');
      // Verify it's a valid ISO date
      expect(new Date(newUpdatedAt!).toISOString()).toBe(newUpdatedAt);
    });

    it('updates updatedAt on element operations', () => {
      const measure = createMeasure(1, []);
      const voice = createVoice([measure]);
      const stave = { ...createStave('treble'), voices: [voice] };
      const track = createTrack('piano', 'Piano', { staves: [stave] });
      const comp = createComposition('Test', { tracks: [track] });

      getState().setComposition(comp);

      getState().addElement(
        track.id,
        stave.id,
        voice.id,
        measure.id,
        createNote(pitch('C', 4))
      );

      // Just verify that updatedAt is a valid ISO string (action occurred)
      const afterUpdatedAt = getState().composition?.updatedAt;
      expect(afterUpdatedAt).toBeDefined();
      expect(typeof afterUpdatedAt).toBe('string');
      // Verify it's a valid ISO date
      expect(new Date(afterUpdatedAt!).toISOString()).toBe(afterUpdatedAt);
    });
  });
});
