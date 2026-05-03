import * as fs from 'fs';
import { transcribeMidi, toComposition } from '../packages/midi-transcriber/src';

const file = 'docs/demo_midi/You Can Become a Hero - Kenzie Smith Piano.mid';
const buffer = fs.readFileSync(file);
const result = transcribeMidi(buffer);
const composition = toComposition(result, 'Test');

const midiNotes = result.parsed.notes;
const ppq = result.parsed.ppq;

console.log(`MIDI notes: ${midiNotes.length}`);
console.log(`Ties detected: ${result.ties.length}`);

// Count composition elements
let noteCount = 0;
let chordCount = 0;
let chordNoteCount = 0;
let tieEndNotes = 0;
let tieStartNotes = 0;

const measures = composition.tracks[0].staves[0].voices[0].measures;
for (const measure of measures) {
  for (const el of measure.elements) {
    if (el.type === 'note') {
      noteCount++;
      if ((el as any).tieEnd) tieEndNotes++;
      if ((el as any).tieStart) tieStartNotes++;
    }
    else if (el.type === 'chord') {
      chordCount++;
      chordNoteCount += (el as any).notes.length;
      if ((el as any).tieEnd) tieEndNotes++;
      if ((el as any).tieStart) tieStartNotes++;
    }
  }
}

console.log(`\n=== Composition Stats ===`);
console.log(`Measures: ${measures.length}`);
console.log(`Single notes: ${noteCount}`);
console.log(`Chords: ${chordCount} (containing ${chordNoteCount} notes)`);
console.log(`Total elements: ${noteCount + chordCount}`);
console.log(`Total note coverage: ${noteCount + chordNoteCount} / ${midiNotes.length} MIDI notes`);
console.log(`\nTie starts: ${tieStartNotes}, Tie ends: ${tieEndNotes}`);

// Check for notes at very close start times that might cause playback issues
console.log(`\n=== Checking for very close start times ===`);
interface NoteInfo { startBeat: number; pitch: string; duration: string }
const allNotes: NoteInfo[] = [];

for (const measure of measures) {
  for (const el of measure.elements) {
    if (el.type === 'note') {
      const note = el as any;
      allNotes.push({
        startBeat: note.startBeat ?? 0,
        pitch: `${note.pitch.step}${note.pitch.octave}`,
        duration: `${note.duration.numerator}/${note.duration.denominator}`
      });
    } else if (el.type === 'chord') {
      const chord = el as any;
      for (const n of chord.notes) {
        allNotes.push({
          startBeat: chord.startBeat ?? 0,
          pitch: `${n.pitch.step}${n.pitch.octave}`,
          duration: `${chord.duration.numerator}/${chord.duration.denominator}`
        });
      }
    }
  }
}

// Sort by start time
allNotes.sort((a, b) => a.startBeat - b.startBeat);

// Find notes that start within 0.02 beats of each other but aren't grouped
let closeNotes = 0;
for (let i = 1; i < allNotes.length; i++) {
  const diff = allNotes[i].startBeat - allNotes[i-1].startBeat;
  if (diff > 0 && diff < 0.02) {
    closeNotes++;
    if (closeNotes <= 10) {
      console.log(`Close: ${allNotes[i-1].pitch}@${allNotes[i-1].startBeat.toFixed(3)} and ${allNotes[i].pitch}@${allNotes[i].startBeat.toFixed(3)} (diff: ${diff.toFixed(4)})`);
    }
  }
}
console.log(`\nTotal very close notes (not grouped as chords): ${closeNotes}`);

// Check for very short durations
console.log(`\n=== Short duration notes ===`);
const shortDurations: { beat: number; pitch: string; durBeats: number }[] = [];
for (const mn of midiNotes) {
  const durBeats = mn.durationTicks / ppq;
  if (durBeats < 0.1) { // Less than 0.1 beats
    shortDurations.push({
      beat: mn.ticks / ppq,
      pitch: mn.name,
      durBeats
    });
  }
}
console.log(`Notes with duration < 0.1 beats: ${shortDurations.length}`);
shortDurations.slice(0, 10).forEach(n => {
  console.log(`  ${n.pitch} at beat ${n.beat.toFixed(2)}, dur=${n.durBeats.toFixed(3)} beats`);
});

// Check what durations we're actually generating
console.log(`\n=== Duration distribution in composition ===`);
const durCounts = new Map<string, number>();
for (const measure of measures) {
  for (const el of measure.elements) {
    if (el.type === 'note' || el.type === 'chord') {
      const dur = (el as any).duration;
      const key = `${dur.numerator}/${dur.denominator}`;
      durCounts.set(key, (durCounts.get(key) || 0) + 1);
    }
  }
}
console.log('Duration -> Count:');
[...durCounts.entries()].sort((a, b) => b[1] - a[1]).forEach(([dur, count]) => {
  console.log(`  ${dur}: ${count}`);
});
