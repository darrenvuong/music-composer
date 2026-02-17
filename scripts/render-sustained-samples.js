#!/usr/bin/env node
/**
 * Render sustained instrument samples from a SoundFont 2 file using FluidSynth.
 *
 * Produces MIDI.js-format JS files (data-URI OGG) that smplr can load via
 * the `instrumentUrl` option, giving us ~8 s of real sustain instead of the
 * ~2 s samples hosted on the CDN.
 *
 * Usage:
 *   node scripts/render-sustained-samples.js [sf2-path] [--force]
 *
 * Defaults to "/tmp/Musyng Kite.sf2" if no path is given.
 * Skips instruments whose output file already exists unless --force is passed.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const FLUIDSYNTH = '/opt/homebrew/bin/fluidsynth';
const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const SAMPLE_RATE = 44100;
const SUSTAIN_S = 8;     // hold the note for 8 seconds
const RELEASE_S = 1.5;   // let it release for 1.5 seconds
const VELOCITY = 80;
const TICKS_PER_BEAT = 480;
const BPM = 120;
const TICKS_PER_SEC = TICKS_PER_BEAT * (BPM / 60); // 960

// Every 3 semitones from A0 (21) to C8 (108) → 30 notes per instrument.
// smplr's spreadRegions() pitch-shifts to fill the gaps (max 1.5 semitones).
const MIDI_NOTES = [];
for (let n = 21; n <= 108; n += 3) MIDI_NOTES.push(n);

const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function midiToNoteName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

// ---------------------------------------------------------------------------
// MIDI file generation
// ---------------------------------------------------------------------------

/** Encode an integer as a MIDI variable-length quantity. */
function vlq(value) {
  if (value < 0) throw new Error('VLQ value must be non-negative');
  if (value < 0x80) return [value];
  const bytes = [];
  bytes.unshift(value & 0x7F);
  value >>= 7;
  while (value > 0) {
    bytes.unshift(0x80 | (value & 0x7F));
    value >>= 7;
  }
  return bytes;
}

/**
 * Create a minimal single-track MIDI file that plays one note on a given
 * program for `sustainTicks` then releases for `releaseTicks`.
 */
function createSingleNoteMidi(program, midiNote, velocity, sustainTicks, releaseTicks) {
  const trackEvents = [];

  // Tempo meta event: FF 51 03 <tempo as 24-bit big-endian>
  const tempo = Math.round(60000000 / BPM); // microseconds per beat
  trackEvents.push(
    ...vlq(0),            // delta = 0
    0xFF, 0x51, 0x03,     // meta: set tempo
    (tempo >> 16) & 0xFF,
    (tempo >> 8) & 0xFF,
    tempo & 0xFF,
  );

  // Program change: C0 <program>
  trackEvents.push(
    ...vlq(0),            // delta = 0
    0xC0, program,
  );

  // Note on: 90 <note> <velocity>
  trackEvents.push(
    ...vlq(0),            // delta = 0
    0x90, midiNote, velocity,
  );

  // Note off: 80 <note> 00
  trackEvents.push(
    ...vlq(sustainTicks), // delta = sustain duration
    0x80, midiNote, 0x00,
  );

  // End of track: FF 2F 00
  trackEvents.push(
    ...vlq(releaseTicks), // delta = release tail
    0xFF, 0x2F, 0x00,
  );

  const trackData = Buffer.from(trackEvents);

  // MIDI header: MThd, length=6, format=0, tracks=1, division
  const header = Buffer.alloc(14);
  header.write('MThd', 0);
  header.writeUInt32BE(6, 4);
  header.writeUInt16BE(0, 8);       // format 0
  header.writeUInt16BE(1, 10);      // 1 track
  header.writeUInt16BE(TICKS_PER_BEAT, 12);

  // Track header: MTrk, length
  const trackHeader = Buffer.alloc(8);
  trackHeader.write('MTrk', 0);
  trackHeader.writeUInt32BE(trackData.length, 4);

  return Buffer.concat([header, trackHeader, trackData]);
}

// ---------------------------------------------------------------------------
// Sustained instruments (GM program number → soundfont name)
// ---------------------------------------------------------------------------

const SUSTAINED_INSTRUMENTS = [
  // Organs (16-23)
  { program: 16, name: 'drawbar_organ' },
  { program: 17, name: 'percussive_organ' },
  { program: 18, name: 'rock_organ' },
  { program: 19, name: 'church_organ' },
  { program: 20, name: 'reed_organ' },
  { program: 21, name: 'accordion' },
  { program: 22, name: 'harmonica' },
  { program: 23, name: 'tango_accordion' },
  // Strings (40-44)
  { program: 40, name: 'violin' },
  { program: 41, name: 'viola' },
  { program: 42, name: 'cello' },
  { program: 43, name: 'contrabass' },
  { program: 44, name: 'tremolo_strings' },
  // Ensemble (48-54, excluding 55 orchestra_hit)
  { program: 48, name: 'string_ensemble_1' },
  { program: 49, name: 'string_ensemble_2' },
  { program: 50, name: 'synth_strings_1' },
  { program: 51, name: 'synth_strings_2' },
  { program: 52, name: 'choir_aahs' },
  { program: 53, name: 'voice_oohs' },
  { program: 54, name: 'synth_choir' },
  // Brass (56-63)
  { program: 56, name: 'trumpet' },
  { program: 57, name: 'trombone' },
  { program: 58, name: 'tuba' },
  { program: 59, name: 'muted_trumpet' },
  { program: 60, name: 'french_horn' },
  { program: 61, name: 'brass_section' },
  { program: 62, name: 'synth_brass_1' },
  { program: 63, name: 'synth_brass_2' },
  // Reed (64-71)
  { program: 64, name: 'soprano_sax' },
  { program: 65, name: 'alto_sax' },
  { program: 66, name: 'tenor_sax' },
  { program: 67, name: 'baritone_sax' },
  { program: 68, name: 'oboe' },
  { program: 69, name: 'english_horn' },
  { program: 70, name: 'bassoon' },
  { program: 71, name: 'clarinet' },
  // Pipe (72-79)
  { program: 72, name: 'piccolo' },
  { program: 73, name: 'flute' },
  { program: 74, name: 'recorder' },
  { program: 75, name: 'pan_flute' },
  { program: 76, name: 'blown_bottle' },
  { program: 77, name: 'shakuhachi' },
  { program: 78, name: 'whistle' },
  { program: 79, name: 'ocarina' },
  // Synth Lead (80-87)
  { program: 80, name: 'lead_1_square' },
  { program: 81, name: 'lead_2_sawtooth' },
  { program: 82, name: 'lead_3_calliope' },
  { program: 83, name: 'lead_4_chiff' },
  { program: 84, name: 'lead_5_charang' },
  { program: 85, name: 'lead_6_voice' },
  { program: 86, name: 'lead_7_fifths' },
  { program: 87, name: 'lead_8_bass_lead' },
  // Synth Pad (88-95)
  { program: 88, name: 'pad_1_new_age' },
  { program: 89, name: 'pad_2_warm' },
  { program: 90, name: 'pad_3_polysynth' },
  { program: 91, name: 'pad_4_choir' },
  { program: 92, name: 'pad_5_bowed' },
  { program: 93, name: 'pad_6_metallic' },
  { program: 94, name: 'pad_7_halo' },
  { program: 95, name: 'pad_8_sweep' },
  // Synth FX (96-103)
  { program: 96, name: 'fx_1_rain' },
  { program: 97, name: 'fx_2_soundtrack' },
  { program: 98, name: 'fx_3_crystal' },
  { program: 99, name: 'fx_4_atmosphere' },
  { program: 100, name: 'fx_5_brightness' },
  { program: 101, name: 'fx_6_goblins' },
  { program: 102, name: 'fx_7_echoes' },
  { program: 103, name: 'fx_8_sci_fi' },
  // Ethnic (selective)
  { program: 109, name: 'bagpipe' },
  { program: 110, name: 'fiddle' },
  { program: 111, name: 'shanai' },
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const sf2Path = process.argv.find(a => a.endsWith('.sf2')) || '/tmp/Musyng Kite.sf2';
const force = process.argv.includes('--force');
const outputDir = path.join(__dirname, '..', 'apps', 'web', 'public', 'soundfonts');
const tempDir = '/tmp/claude/soundfont-render';

// Verify prerequisites
if (!fs.existsSync(sf2Path)) {
  console.error(`SF2 file not found: ${sf2Path}`);
  process.exit(1);
}
try { execSync(`"${FLUIDSYNTH}" --version`, { stdio: 'pipe' }); } catch {
  console.error(`FluidSynth not found at ${FLUIDSYNTH}`);
  process.exit(1);
}
try { execSync(`"${FFMPEG}" -version`, { stdio: 'pipe' }); } catch {
  console.error(`ffmpeg not found at ${FFMPEG}`);
  process.exit(1);
}

fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(tempDir, { recursive: true });

const sustainTicks = Math.round(SUSTAIN_S * TICKS_PER_SEC);
const releaseTicks = Math.round(RELEASE_S * TICKS_PER_SEC);

const total = SUSTAINED_INSTRUMENTS.length;
let completed = 0;
let skipped = 0;

console.log(`Rendering ${total} sustained instruments, ${MIDI_NOTES.length} notes each`);
console.log(`SF2: ${sf2Path}`);
console.log(`Output: ${outputDir}`);
console.log(`Force: ${force}\n`);

for (const inst of SUSTAINED_INSTRUMENTS) {
  const outputFile = path.join(outputDir, `${inst.name}-ogg.js`);

  if (!force && fs.existsSync(outputFile)) {
    skipped++;
    completed++;
    console.log(`[${completed}/${total}] Skipping ${inst.name} (exists)`);
    continue;
  }

  const t0 = Date.now();
  console.log(`[${completed + 1}/${total}] Rendering ${inst.name} (program ${inst.program})...`);

  const samples = {};

  for (let i = 0; i < MIDI_NOTES.length; i++) {
    const midiNote = MIDI_NOTES[i];
    const noteName = midiToNoteName(midiNote);
    const midiFile = path.join(tempDir, `${inst.name}_${midiNote}.mid`);
    const wavFile = path.join(tempDir, `${inst.name}_${midiNote}.wav`);
    const oggFile = path.join(tempDir, `${inst.name}_${midiNote}.ogg`);

    try {
      // Generate a MIDI file for this single note
      const midiData = createSingleNoteMidi(inst.program, midiNote, VELOCITY, sustainTicks, releaseTicks);
      fs.writeFileSync(midiFile, midiData);

      // Render MIDI → WAV with FluidSynth
      execSync(
        `"${FLUIDSYNTH}" -ni -F "${wavFile}" -r ${SAMPLE_RATE} "${sf2Path}" "${midiFile}"`,
        { stdio: 'pipe', timeout: 30000 }
      );

      // Convert WAV → OGG with silence trimming
      // Uses native vorbis encoder (libvorbis not available in this ffmpeg build)
      execSync(
        `"${FFMPEG}" -y -i "${wavFile}" ` +
        `-af "silenceremove=stop_periods=1:stop_threshold=-60dB:stop_duration=0.1" ` +
        `-codec:a vorbis -strict -2 -qscale:a 4 "${oggFile}"`,
        { stdio: 'pipe', timeout: 30000 }
      );

      // Base64-encode into data URI
      const oggData = fs.readFileSync(oggFile);
      samples[noteName] = `data:audio/ogg;base64,${oggData.toString('base64')}`;
    } catch (err) {
      console.warn(`    WARNING: Failed to render ${inst.name} note ${noteName} (MIDI ${midiNote}): ${err.message}`);
    }

    // Clean up temp files
    try { fs.unlinkSync(midiFile); } catch {}
    try { fs.unlinkSync(wavFile); } catch {}
    try { fs.unlinkSync(oggFile); } catch {}

    if ((i + 1) % 10 === 0) {
      process.stdout.write(`    ${i + 1}/${MIDI_NOTES.length} notes\r`);
    }
  }

  // Write MIDI.js Soundfont format
  const noteCount = Object.keys(samples).length;
  if (noteCount === 0) {
    console.warn(`    WARNING: No notes rendered for ${inst.name}, skipping output file`);
    completed++;
    continue;
  }

  // Output in the standard MIDI.js Soundfont format with trailing commas.
  // smplr's midiJsToJson parser uses lastIndexOf(",") to find the end of
  // the object, so every entry MUST end with a comma (including the last).
  const entries = Object.entries(samples)
    .map(([note, uri]) => `"${note}": "${uri}",`)
    .join('\n');
  const jsContent =
    'if (typeof(MIDI) === "undefined") var MIDI = {};\n' +
    'if (typeof(MIDI.Soundfont) === "undefined") MIDI.Soundfont = {};\n' +
    `MIDI.Soundfont.${inst.name} = {\n${entries}\n};\n`;

  fs.writeFileSync(outputFile, jsContent);
  const sizeMB = (fs.statSync(outputFile).size / (1024 * 1024)).toFixed(1);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  completed++;
  console.log(`    Done: ${noteCount} notes, ${sizeMB} MB, ${elapsed}s`);
}

console.log(`\nComplete! ${completed} instruments processed (${skipped} skipped).`);
