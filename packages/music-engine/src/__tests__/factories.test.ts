import {
  createNote,
  createRest,
  createChord,
  createTuplet,
  createMeasure,
  createVoice,
  createPart,
  createTrack,
  createComposition,
  pitch,
} from '../factories';
import { QUARTER_NOTE, EIGHTH_NOTE, HALF_NOTE, WHOLE_NOTE } from '../duration';

describe('Factory Functions', () => {
  describe('createNote', () => {
    it('creates note with default quarter note duration', () => {
      const note = createNote(pitch('C', 4));

      expect(note.type).toBe('note');
      expect(note.id).toMatch(/^note-/);
      expect(note.pitch).toEqual({ step: 'C', octave: 4 });
      expect(note.duration).toEqual(QUARTER_NOTE);
    });

    it('creates note with custom duration', () => {
      const note = createNote(pitch('D', 5), HALF_NOTE);

      expect(note.duration).toEqual(HALF_NOTE);
    });

    it('creates note with accidental', () => {
      const note = createNote(pitch('F', 4), QUARTER_NOTE, { accidental: 'sharp' });

      expect(note.accidental).toBe('sharp');
    });

    it('creates note with tie start', () => {
      const note = createNote(pitch('G', 4), QUARTER_NOTE, { tieStart: true });

      expect(note.tieStart).toBe(true);
      expect(note.tieEnd).toBeUndefined();
    });

    it('creates note with tie end', () => {
      const note = createNote(pitch('A', 4), QUARTER_NOTE, { tieEnd: true });

      expect(note.tieEnd).toBe(true);
      expect(note.tieStart).toBeUndefined();
    });

    it('creates unique IDs for each note', () => {
      const note1 = createNote(pitch('C', 4));
      const note2 = createNote(pitch('C', 4));

      expect(note1.id).not.toBe(note2.id);
    });
  });

  describe('createRest', () => {
    it('creates rest with default quarter note duration', () => {
      const rest = createRest();

      expect(rest.type).toBe('rest');
      expect(rest.id).toMatch(/^rest-/);
      expect(rest.duration).toEqual(QUARTER_NOTE);
    });

    it('creates rest with custom duration', () => {
      const rest = createRest(WHOLE_NOTE);

      expect(rest.duration).toEqual(WHOLE_NOTE);
    });
  });

  describe('createChord', () => {
    it('creates chord with multiple notes', () => {
      const chord = createChord([
        { pitch: pitch('C', 4) },
        { pitch: pitch('E', 4) },
        { pitch: pitch('G', 4) },
      ]);

      expect(chord.type).toBe('chord');
      expect(chord.id).toMatch(/^chord-/);
      expect(chord.notes).toHaveLength(3);
      expect(chord.duration).toEqual(QUARTER_NOTE);
    });

    it('creates chord with custom duration', () => {
      const chord = createChord(
        [{ pitch: pitch('D', 4) }, { pitch: pitch('F', 4) }],
        HALF_NOTE
      );

      expect(chord.duration).toEqual(HALF_NOTE);
    });

    it('creates chord with accidentals on notes', () => {
      const chord = createChord([
        { pitch: pitch('C', 4) },
        { pitch: pitch('E', 4), accidental: 'flat' },
      ]);

      expect(chord.notes[1].accidental).toBe('flat');
    });

    it('creates chord with tie', () => {
      const chord = createChord(
        [{ pitch: pitch('C', 4) }, { pitch: pitch('E', 4) }],
        QUARTER_NOTE,
        { tieStart: true, tieEnd: true }
      );

      expect(chord.tieStart).toBe(true);
      expect(chord.tieEnd).toBe(true);
    });
  });

  describe('createTuplet', () => {
    it('creates triplet by default (3:2)', () => {
      const tuplet = createTuplet([
        createNote(pitch('C', 4), EIGHTH_NOTE),
        createNote(pitch('D', 4), EIGHTH_NOTE),
        createNote(pitch('E', 4), EIGHTH_NOTE),
      ]);

      expect(tuplet.type).toBe('tuplet');
      expect(tuplet.id).toMatch(/^tuplet-/);
      expect(tuplet.ratio).toEqual({ actual: 3, normal: 2 });
      expect(tuplet.elements).toHaveLength(3);
      expect(tuplet.bracket).toBe(true); // default bracket on
    });

    it('creates quintuplet (5:4)', () => {
      const tuplet = createTuplet(
        [
          createNote(pitch('C', 4)),
          createNote(pitch('D', 4)),
          createNote(pitch('E', 4)),
          createNote(pitch('F', 4)),
          createNote(pitch('G', 4)),
        ],
        { actual: 5, normal: 4 }
      );

      expect(tuplet.ratio).toEqual({ actual: 5, normal: 4 });
    });

    it('creates duplet (2:3)', () => {
      const tuplet = createTuplet(
        [createNote(pitch('C', 4)), createNote(pitch('D', 4))],
        { actual: 2, normal: 3 }
      );

      expect(tuplet.ratio).toEqual({ actual: 2, normal: 3 });
    });

    it('creates tuplet without bracket', () => {
      const tuplet = createTuplet(
        [createNote(pitch('C', 4)), createNote(pitch('D', 4)), createNote(pitch('E', 4))],
        { actual: 3, normal: 2 },
        { bracket: false }
      );

      expect(tuplet.bracket).toBe(false);
    });
  });

  describe('createMeasure', () => {
    it('creates empty measure', () => {
      const measure = createMeasure(1);

      expect(measure.id).toMatch(/^measure-/);
      expect(measure.number).toBe(1);
      expect(measure.elements).toEqual([]);
      expect(measure.timeSignature).toBeUndefined();
    });

    it('creates measure with elements', () => {
      const measure = createMeasure(1, [
        createNote(pitch('C', 4)),
        createNote(pitch('D', 4)),
      ]);

      expect(measure.elements).toHaveLength(2);
    });

    it('creates measure with time signature override', () => {
      const measure = createMeasure(1, [], { numerator: 3, denominator: 4 });

      expect(measure.timeSignature).toEqual({ numerator: 3, denominator: 4 });
    });
  });

  describe('createVoice', () => {
    it('creates empty voice', () => {
      const voice = createVoice();

      expect(voice.id).toMatch(/^voice-/);
      expect(voice.measures).toEqual([]);
      expect(voice.name).toBeUndefined();
    });

    it('creates voice with name', () => {
      const voice = createVoice([], 'Soprano');

      expect(voice.name).toBe('Soprano');
    });

    it('creates voice with measures', () => {
      const voice = createVoice([
        createMeasure(1, [createNote(pitch('C', 4))]),
        createMeasure(2, [createNote(pitch('D', 4))]),
      ]);

      expect(voice.measures).toHaveLength(2);
    });
  });

  describe('createPart', () => {
    it('creates part with default voice', () => {
      const part = createPart();

      expect(part.id).toMatch(/^part-/);
      expect(part.voices).toHaveLength(1);
      expect(part.name).toBeUndefined();
    });

    it('creates part with name', () => {
      const part = createPart([], 'Right Hand');

      expect(part.name).toBe('Right Hand');
    });

    it('creates part with custom voices', () => {
      const part = createPart([createVoice([], 'Top'), createVoice([], 'Bottom')]);

      expect(part.voices).toHaveLength(2);
      expect(part.voices[0].name).toBe('Top');
      expect(part.voices[1].name).toBe('Bottom');
    });
  });

  describe('createTrack', () => {
    it('creates track with instrument ID and default part', () => {
      const track = createTrack('piano');

      expect(track.id).toMatch(/^track-/);
      expect(track.name).toBe('Piano'); // Name defaults to instrument display name
      expect(track.instrumentId).toBe('piano');
      expect(track.parts).toHaveLength(1);
      expect(track.staves).toHaveLength(2); // Piano has treble + bass staves
      expect(track.staves?.[0].clef).toBe('treble');
      expect(track.staves?.[1].clef).toBe('bass');
      expect(track.volume).toBe(1);
      expect(track.pan).toBe(0);
      expect(track.muted).toBe(false);
      expect(track.solo).toBe(false);
    });

    it('creates track with custom name', () => {
      const track = createTrack('violin', 'First Violin');

      expect(track.instrumentId).toBe('violin');
      expect(track.name).toBe('First Violin');
    });

    it('creates track with transposition', () => {
      const track = createTrack('clarinet-bb', 'Bb Clarinet', { transposition: -2 });

      expect(track.transposition).toBe(-2);
    });

    it('creates track with custom parts', () => {
      const track = createTrack('piano', 'Piano', {
        parts: [createPart([], 'Right Hand'), createPart([], 'Left Hand')],
      });

      expect(track.parts).toHaveLength(2);
    });

    it('creates track with playback controls', () => {
      const track = createTrack('guitar', 'Guitar', {
        volume: 0.8,
        pan: -0.5,
        muted: true,
        solo: false,
      });

      expect(track.volume).toBe(0.8);
      expect(track.pan).toBe(-0.5);
      expect(track.muted).toBe(true);
      expect(track.solo).toBe(false);
    });
  });

  describe('createComposition', () => {
    it('creates composition with defaults', () => {
      const comp = createComposition('My Song');

      expect(comp.schemaVersion).toBe(1);
      expect(comp.id).toMatch(/^composition-/);
      expect(comp.title).toBe('My Song');
      expect(comp.timeSignature).toEqual({ numerator: 4, denominator: 4 });
      expect(comp.keySignature).toEqual({ fifths: 0, mode: 'major' });
      expect(comp.tempo).toBe(120);
      expect(comp.tracks).toHaveLength(1);
      expect(comp.tracks[0].name).toBe('Piano');
      expect(comp.createdAt).toBeDefined();
      expect(comp.updatedAt).toBeDefined();
    });

    it('creates composition with custom options', () => {
      const comp = createComposition('Waltz in A minor', {
        composer: 'Test Composer',
        timeSignature: { numerator: 3, denominator: 4 },
        keySignature: { fifths: 0, mode: 'minor' },
        tempo: 140,
      });

      expect(comp.title).toBe('Waltz in A minor');
      expect(comp.composer).toBe('Test Composer');
      expect(comp.timeSignature).toEqual({ numerator: 3, denominator: 4 });
      expect(comp.keySignature).toEqual({ fifths: 0, mode: 'minor' });
      expect(comp.tempo).toBe(140);
    });

    it('creates composition with custom tracks', () => {
      const comp = createComposition('Orchestra', {
        tracks: [
          createTrack('violin', 'Violin I'),
          createTrack('violin', 'Violin II'),
          createTrack('viola', 'Viola'),
          createTrack('cello', 'Cello'),
        ],
      });

      expect(comp.tracks).toHaveLength(4);
    });
  });

  describe('pitch helper', () => {
    it('creates pitch with step and octave', () => {
      const p = pitch('C', 4);

      expect(p).toEqual({ step: 'C', octave: 4 });
    });

    it('creates pitch with alter (sharp)', () => {
      const p = pitch('F', 4, 1);

      expect(p).toEqual({ step: 'F', octave: 4, alter: 1 });
    });

    it('creates pitch with alter (flat)', () => {
      const p = pitch('B', 3, -1);

      expect(p).toEqual({ step: 'B', octave: 3, alter: -1 });
    });

    it('creates pitch with double sharp', () => {
      const p = pitch('G', 5, 2);

      expect(p).toEqual({ step: 'G', octave: 5, alter: 2 });
    });
  });
});
