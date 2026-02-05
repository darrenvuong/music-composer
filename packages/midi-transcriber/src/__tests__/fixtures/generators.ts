/**
 * MIDI Test Fixture Generators
 *
 * Programmatically generates complex MIDI test files for stress-testing
 * the transcription pipeline. Uses @tonejs/midi for reliable, controlled
 * test fixtures.
 */

import { Midi } from '@tonejs/midi';

/**
 * Multi-track MIDI with 4 instruments.
 * Simulates a simple orchestral arrangement:
 * - Track 1: Violin melody (treble)
 * - Track 2: Viola harmony (alto)
 * - Track 3: Cello bass line (bass)
 * - Track 4: Piano chords
 */
export function generateMultiTrackMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(120);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4],
  });

  // Track 1: Violin melody (high register)
  const violin = midi.addTrack();
  violin.name = 'Violin';
  const violinNotes = [
    { midi: 76, time: 0, duration: 0.5 },    // E5
    { midi: 79, time: 0.5, duration: 0.5 },  // G5
    { midi: 81, time: 1, duration: 0.5 },    // A5
    { midi: 79, time: 1.5, duration: 0.5 },  // G5
    { midi: 76, time: 2, duration: 1 },      // E5
    { midi: 74, time: 3, duration: 0.5 },    // D5
    { midi: 76, time: 3.5, duration: 0.5 },  // E5
  ];
  for (const note of violinNotes) {
    violin.addNote({ ...note, velocity: 0.75 });
  }

  // Track 2: Viola harmony (mid register)
  const viola = midi.addTrack();
  viola.name = 'Viola';
  const violaNotes = [
    { midi: 64, time: 0, duration: 0.5 },    // E4
    { midi: 67, time: 0.5, duration: 0.5 },  // G4
    { midi: 69, time: 1, duration: 0.5 },    // A4
    { midi: 67, time: 1.5, duration: 0.5 },  // G4
    { midi: 64, time: 2, duration: 1 },      // E4
    { midi: 62, time: 3, duration: 0.5 },    // D4
    { midi: 64, time: 3.5, duration: 0.5 },  // E4
  ];
  for (const note of violaNotes) {
    viola.addNote({ ...note, velocity: 0.65 });
  }

  // Track 3: Cello bass line (low register)
  const cello = midi.addTrack();
  cello.name = 'Cello';
  const celloNotes = [
    { midi: 40, time: 0, duration: 1 },      // E2
    { midi: 43, time: 1, duration: 1 },      // G2
    { midi: 45, time: 2, duration: 1 },      // A2
    { midi: 40, time: 3, duration: 1 },      // E2
  ];
  for (const note of celloNotes) {
    cello.addNote({ ...note, velocity: 0.7 });
  }

  // Track 4: Piano chords
  const piano = midi.addTrack();
  piano.name = 'Piano';
  // E minor chord
  for (const midi of [52, 55, 59]) {
    piano.addNote({ midi, time: 0, duration: 0.5, velocity: 0.6 });
  }
  // G major chord
  for (const midi of [55, 59, 62]) {
    piano.addNote({ midi, time: 0.5, duration: 0.5, velocity: 0.6 });
  }
  // A minor chord
  for (const midi of [57, 60, 64]) {
    piano.addNote({ midi, time: 1, duration: 0.5, velocity: 0.6 });
  }
  // G major chord
  for (const midi of [55, 59, 62]) {
    piano.addNote({ midi, time: 1.5, duration: 0.5, velocity: 0.6 });
  }
  // E minor chord (longer)
  for (const midi of [52, 55, 59]) {
    piano.addNote({ midi, time: 2, duration: 2, velocity: 0.6 });
  }

  return midi.toArray().buffer;
}

/**
 * MIDI with key signature change mid-piece.
 * Starts in C major, modulates to G major at measure 3.
 */
export function generateKeyChangeMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(100);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4],
  });

  // Note: @tonejs/midi keySignatures don't reliably round-trip,
  // but we can still test handling of different pitch content

  const track = midi.addTrack();
  track.name = 'Melody';

  // Section 1: C major scale (measures 1-2)
  const cMajorNotes = [
    { midi: 60, time: 0, duration: 0.5 },      // C4
    { midi: 62, time: 0.5, duration: 0.5 },    // D4
    { midi: 64, time: 1, duration: 0.5 },      // E4
    { midi: 65, time: 1.5, duration: 0.5 },    // F4 (natural)
    { midi: 67, time: 2, duration: 0.5 },      // G4
    { midi: 69, time: 2.5, duration: 0.5 },    // A4
    { midi: 71, time: 3, duration: 0.5 },      // B4
    { midi: 72, time: 3.5, duration: 0.5 },    // C5
  ];

  // Section 2: G major scale (measures 3-4), F# instead of F natural
  const gMajorNotes = [
    { midi: 67, time: 4, duration: 0.5 },      // G4
    { midi: 69, time: 4.5, duration: 0.5 },    // A4
    { midi: 71, time: 5, duration: 0.5 },      // B4
    { midi: 72, time: 5.5, duration: 0.5 },    // C5
    { midi: 74, time: 6, duration: 0.5 },      // D5
    { midi: 76, time: 6.5, duration: 0.5 },    // E5
    { midi: 78, time: 7, duration: 0.5 },      // F#5 (sharped)
    { midi: 79, time: 7.5, duration: 0.5 },    // G5
  ];

  for (const note of [...cMajorNotes, ...gMajorNotes]) {
    track.addNote({ ...note, velocity: 0.7 });
  }

  return midi.toArray().buffer;
}

/**
 * MIDI with time signature change mid-piece.
 * Starts in 4/4, changes to 3/4 at measure 3.
 */
export function generateTimeSignatureChangeMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(120);

  // 4/4 at start
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4],
  });

  // 3/4 at measure 3 (after 2 measures of 4/4 = 8 beats = 8 * 480 = 3840 ticks at PPQ 480)
  midi.header.timeSignatures.push({
    ticks: 3840,
    timeSignature: [3, 4],
  });

  const track = midi.addTrack();
  track.name = 'Rhythm Demo';

  // Section 1: 4/4 time (measures 1-2)
  // 4 quarter notes per measure
  for (let beat = 0; beat < 8; beat++) {
    track.addNote({
      midi: 60 + (beat % 4) * 2,
      time: beat * 0.5,
      duration: 0.45,
      velocity: beat % 4 === 0 ? 0.9 : 0.6, // Accent beat 1
    });
  }

  // Section 2: 3/4 time (measures 3-4)
  // 3 quarter notes per measure - waltz feel
  const startTime = 4; // Start at beat 8 (4 seconds at 120 BPM)
  for (let beat = 0; beat < 6; beat++) {
    track.addNote({
      midi: 72 + (beat % 3) * 2,
      time: startTime + beat * 0.5,
      duration: 0.45,
      velocity: beat % 3 === 0 ? 0.9 : 0.5, // Strong downbeat, lighter 2 and 3
    });
  }

  return midi.toArray().buffer;
}

/**
 * Dense notes MIDI - many notes per second.
 * Tests performance with rapid passages (16th notes at fast tempo).
 */
export function generateDenseNotesMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(160); // Fast tempo
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4],
  });

  const track = midi.addTrack();
  track.name = 'Fast Passage';

  // Generate 4 measures of 16th notes (64 notes)
  // At 160 BPM, 16th note = 0.09375 seconds
  const sixteenthDuration = 60 / 160 / 4; // Quarter / 4

  // Create a rapid arpeggio pattern
  const arpeggio = [60, 64, 67, 72, 67, 64]; // C major arpeggio up and down
  for (let i = 0; i < 64; i++) {
    const pitch = arpeggio[i % arpeggio.length];
    track.addNote({
      midi: pitch + Math.floor(i / 16) * 12, // Shift up an octave every measure
      time: i * sixteenthDuration,
      duration: sixteenthDuration * 0.9, // Slight gap between notes
      velocity: 0.7 + (i % 4 === 0 ? 0.2 : 0), // Accent downbeats
    });
  }

  return midi.toArray().buffer;
}

/**
 * Combined complex MIDI with all challenges.
 * - Multiple tracks (5)
 * - Key change
 * - Time signature change
 * - Dense passages
 * - Wide dynamic range
 * - Chords and arpeggios
 */
export function generateFullOrchestralMidi(): ArrayBuffer {
  const midi = new Midi();
  midi.header.setTempo(108);

  // Time signature changes
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [4, 4],
  });
  midi.header.timeSignatures.push({
    ticks: 3840, // After 2 measures
    timeSignature: [6, 8],
  });

  // Track 1: Flute - melody with ornaments
  const flute = midi.addTrack();
  flute.name = 'Flute';
  const fluteMelody = [
    { midi: 79, time: 0, duration: 0.5, velocity: 0.7 },      // G5
    { midi: 81, time: 0.5, duration: 0.25, velocity: 0.6 },   // A5 (quick)
    { midi: 79, time: 0.75, duration: 0.25, velocity: 0.6 },  // G5 (quick)
    { midi: 76, time: 1, duration: 1, velocity: 0.75 },       // E5 (held)
    { midi: 74, time: 2, duration: 0.5, velocity: 0.65 },     // D5
    { midi: 76, time: 2.5, duration: 0.5, velocity: 0.65 },   // E5
    { midi: 79, time: 3, duration: 1, velocity: 0.8 },        // G5 (strong)
  ];
  for (const note of fluteMelody) {
    flute.addNote(note);
  }

  // Track 2: Clarinet - counter melody
  const clarinet = midi.addTrack();
  clarinet.name = 'Clarinet';
  const clarinetNotes = [
    { midi: 67, time: 0, duration: 1, velocity: 0.6 },        // G4
    { midi: 64, time: 1, duration: 1, velocity: 0.55 },       // E4
    { midi: 62, time: 2, duration: 0.5, velocity: 0.6 },      // D4
    { midi: 64, time: 2.5, duration: 0.5, velocity: 0.55 },   // E4
    { midi: 67, time: 3, duration: 1, velocity: 0.65 },       // G4
  ];
  for (const note of clarinetNotes) {
    clarinet.addNote(note);
  }

  // Track 3: Strings - chords with wide dynamics
  const strings = midi.addTrack();
  strings.name = 'Strings';
  // pp chord
  for (const m of [55, 59, 64, 67]) {
    strings.addNote({ midi: m, time: 0, duration: 2, velocity: 0.3 });
  }
  // ff chord
  for (const m of [52, 55, 59, 64]) {
    strings.addNote({ midi: m, time: 2, duration: 2, velocity: 0.95 });
  }

  // Track 4: Bass - foundation
  const bass = midi.addTrack();
  bass.name = 'Bass';
  const bassNotes = [
    { midi: 40, time: 0, duration: 1, velocity: 0.7 },        // E2
    { midi: 36, time: 1, duration: 1, velocity: 0.7 },        // C2
    { midi: 38, time: 2, duration: 1, velocity: 0.75 },       // D2
    { midi: 43, time: 3, duration: 1, velocity: 0.7 },        // G2
  ];
  for (const note of bassNotes) {
    bass.addNote(note);
  }

  // Track 5: Percussion-like pattern (using piano)
  const rhythm = midi.addTrack();
  rhythm.name = 'Rhythm';
  // 16th note pattern in second half (after time sig change)
  const eighthDuration = 60 / 108 / 2;
  for (let i = 0; i < 12; i++) {
    rhythm.addNote({
      midi: 48 + (i % 3) * 4,
      time: 4 + i * eighthDuration,
      duration: eighthDuration * 0.8,
      velocity: i % 3 === 0 ? 0.8 : 0.5,
    });
  }

  return midi.toArray().buffer;
}
