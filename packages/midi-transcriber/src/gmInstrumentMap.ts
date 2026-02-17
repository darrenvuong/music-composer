/**
 * Maps General MIDI program numbers to application instrument IDs.
 *
 * GM program numbers (0-127) identify instruments in MIDI files.
 * Every program is mapped — smplr's Soundfont class supports all 128
 * GM instruments natively, so we use exact matches instead of falling
 * back to piano.
 */

/**
 * Complete GM program number → instrument ID mapping.
 * All 128 GM programs are covered. IDs that match our instrument registry
 * (e.g., 'piano', 'violin') use the registry name. Others use kebab-case
 * GM names (e.g., 'ocarina', 'synth-bass-1') loaded via SOUNDFONT_MAP.
 */
const GM_PROGRAM_MAP: Record<number, string> = {
  // Piano (0-7)
  0: 'piano',                    // Acoustic Grand Piano
  1: 'bright-piano',             // Bright Acoustic Piano
  2: 'electric-grand-piano',     // Electric Grand Piano
  3: 'honky-tonk-piano',         // Honky-tonk Piano
  4: 'electric-piano-1',         // Electric Piano 1
  5: 'electric-piano-2',         // Electric Piano 2
  6: 'harpsichord',              // Harpsichord
  7: 'clavinet',                 // Clavinet

  // Chromatic Percussion (8-15)
  8: 'celesta',                  // Celesta
  9: 'glockenspiel',             // Glockenspiel
  10: 'music-box',               // Music Box
  11: 'vibraphone',              // Vibraphone
  12: 'marimba',                 // Marimba
  13: 'xylophone',               // Xylophone
  14: 'tubular-bells',           // Tubular Bells
  15: 'dulcimer',                // Dulcimer

  // Organ (16-23)
  16: 'drawbar-organ',           // Drawbar Organ
  17: 'percussive-organ',        // Percussive Organ
  18: 'rock-organ',              // Rock Organ
  19: 'pipe-organ',              // Church Organ
  20: 'reed-organ',              // Reed Organ
  21: 'accordion',               // Accordion
  22: 'harmonica',               // Harmonica
  23: 'tango-accordion',         // Tango Accordion

  // Guitar (24-31)
  24: 'acoustic-guitar-nylon',   // Acoustic Guitar (nylon)
  25: 'acoustic-guitar-steel',   // Acoustic Guitar (steel)
  26: 'electric-guitar-jazz',    // Electric Guitar (jazz)
  27: 'electric-guitar-clean',   // Electric Guitar (clean)
  28: 'electric-guitar-muted',   // Electric Guitar (muted)
  29: 'overdriven-guitar',       // Overdriven Guitar
  30: 'distortion-guitar',       // Distortion Guitar
  31: 'guitar-harmonics',        // Guitar Harmonics

  // Bass (32-39)
  32: 'acoustic-bass',           // Acoustic Bass
  33: 'electric-bass',           // Electric Bass (finger)
  34: 'electric-bass-pick',      // Electric Bass (pick)
  35: 'fretless-bass',           // Fretless Bass
  36: 'slap-bass-1',             // Slap Bass 1
  37: 'slap-bass-2',             // Slap Bass 2
  38: 'synth-bass-1',            // Synth Bass 1
  39: 'synth-bass-2',            // Synth Bass 2

  // Strings (40-47)
  40: 'violin',                  // Violin
  41: 'viola',                   // Viola
  42: 'cello',                   // Cello
  43: 'contrabass',              // Contrabass
  44: 'tremolo-strings',         // Tremolo Strings
  45: 'pizzicato-strings',       // Pizzicato Strings
  46: 'harp',                    // Orchestral Harp
  47: 'timpani',                 // Timpani

  // Ensemble (48-55)
  48: 'string-ensemble-1',       // String Ensemble 1
  49: 'string-ensemble-2',       // String Ensemble 2
  50: 'synth-strings-1',         // Synth Strings 1
  51: 'synth-strings-2',         // Synth Strings 2
  52: 'choir-aahs',              // Choir Aahs
  53: 'voice-oohs',              // Voice Oohs
  54: 'synth-choir',             // Synth Choir
  55: 'orchestra-hit',           // Orchestra Hit

  // Brass (56-63)
  56: 'trumpet',                 // Trumpet
  57: 'trombone',                // Trombone
  58: 'tuba',                    // Tuba
  59: 'muted-trumpet',           // Muted Trumpet
  60: 'french-horn',             // French Horn
  61: 'brass-section',           // Brass Section
  62: 'synth-brass-1',           // Synth Brass 1
  63: 'synth-brass-2',           // Synth Brass 2

  // Reed (64-71)
  64: 'soprano-sax',             // Soprano Sax
  65: 'alto-saxophone',          // Alto Sax
  66: 'tenor-saxophone',         // Tenor Sax
  67: 'baritone-sax',            // Baritone Sax
  68: 'oboe',                    // Oboe
  69: 'english-horn',            // English Horn
  70: 'bassoon',                 // Bassoon
  71: 'clarinet',                // Clarinet

  // Pipe (72-79)
  72: 'piccolo',                 // Piccolo
  73: 'flute',                   // Flute
  74: 'recorder',                // Recorder
  75: 'pan-flute',               // Pan Flute
  76: 'blown-bottle',            // Blown Bottle
  77: 'shakuhachi',              // Shakuhachi
  78: 'whistle',                 // Whistle
  79: 'ocarina',                 // Ocarina

  // Synth Lead (80-87)
  80: 'lead-square',             // Lead 1 (square)
  81: 'lead-sawtooth',           // Lead 2 (sawtooth)
  82: 'lead-calliope',           // Lead 3 (calliope)
  83: 'lead-chiff',              // Lead 4 (chiff)
  84: 'lead-charang',            // Lead 5 (charang)
  85: 'lead-voice',              // Lead 6 (voice)
  86: 'lead-fifths',             // Lead 7 (fifths)
  87: 'lead-bass-lead',          // Lead 8 (bass + lead)

  // Synth Pad (88-95)
  88: 'pad-new-age',             // Pad 1 (new age)
  89: 'pad-warm',                // Pad 2 (warm)
  90: 'pad-polysynth',           // Pad 3 (polysynth)
  91: 'pad-choir',               // Pad 4 (choir)
  92: 'pad-bowed',               // Pad 5 (bowed)
  93: 'pad-metallic',            // Pad 6 (metallic)
  94: 'pad-halo',                // Pad 7 (halo)
  95: 'pad-sweep',               // Pad 8 (sweep)

  // Synth Effects (96-103)
  96: 'fx-rain',                 // FX 1 (rain)
  97: 'fx-soundtrack',           // FX 2 (soundtrack)
  98: 'fx-crystal',              // FX 3 (crystal)
  99: 'fx-atmosphere',           // FX 4 (atmosphere)
  100: 'fx-brightness',          // FX 5 (brightness)
  101: 'fx-goblins',             // FX 6 (goblins)
  102: 'fx-echoes',              // FX 7 (echoes)
  103: 'fx-sci-fi',              // FX 8 (sci-fi)

  // Ethnic (104-111)
  104: 'sitar',                  // Sitar
  105: 'banjo',                  // Banjo
  106: 'shamisen',               // Shamisen
  107: 'koto',                   // Koto
  108: 'kalimba',                // Kalimba
  109: 'bagpipe',                // Bagpipe
  110: 'fiddle',                 // Fiddle
  111: 'shanai',                 // Shanai

  // Percussive (112-119)
  112: 'tinkle-bell',            // Tinkle Bell
  113: 'agogo',                  // Agogo
  114: 'steel-drums',            // Steel Drums
  115: 'woodblock',              // Woodblock
  116: 'taiko-drum',             // Taiko Drum
  117: 'melodic-tom',            // Melodic Tom
  118: 'synth-drum',             // Synth Drum
  119: 'reverse-cymbal',         // Reverse Cymbal

  // Sound Effects (120-127)
  120: 'guitar-fret-noise',      // Guitar Fret Noise
  121: 'breath-noise',           // Breath Noise
  122: 'seashore',               // Seashore
  123: 'bird-tweet',             // Bird Tweet
  124: 'telephone-ring',         // Telephone Ring
  125: 'helicopter',             // Helicopter
  126: 'applause',               // Applause
  127: 'gunshot',                // Gunshot
};

/**
 * Map a GM program number and MIDI channel to an application instrument ID.
 *
 * @param programNumber - GM program number (0-127)
 * @param channel - MIDI channel (0-15; channel 9 = drums in GM)
 * @returns The application instrument ID (e.g., 'piano', 'violin', 'ocarina')
 */
export function gmProgramToInstrumentId(programNumber: number, channel: number): string {
  // GM channel 9 (10 in 1-indexed) is always percussion
  if (channel === 9) {
    return 'drum-kit';
  }

  return GM_PROGRAM_MAP[programNumber] ?? 'piano';
}
