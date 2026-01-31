import * as fs from 'fs';
import * as path from 'path';
import { transcribeMidi, summarizeTranscription } from './src';

const midiPath = path.resolve(__dirname, '../../docs/demo_midi/zimmer_hans_interstellar_main_theme.mid');
console.log('Loading MIDI from:', midiPath);
const buffer = fs.readFileSync(midiPath);
const result = transcribeMidi(buffer.buffer);

console.log('=== TRANSCRIPTION RESULT ===\n');
console.log(summarizeTranscription(result));

console.log('\n=== DETAILS ===');
console.log('Key method:', result.inferredKey.method);
console.log('Key confidence:', (result.confidence.keySignature * 100).toFixed(0) + '%');
console.log('Tie confidence:', (result.confidence.ties * 100).toFixed(0) + '%');
console.log('Tuplet confidence:', (result.confidence.tuplets * 100).toFixed(0) + '%');

if (result.warnings.length > 0) {
  console.log('\n=== WARNINGS ===');
  result.warnings.forEach((w: string) => console.log('-', w));
}
