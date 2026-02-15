/**
 * Drum Pattern Demos
 *
 * Provides demo compositions with pre-configured drum patterns
 * for the DrumSequencer. Each demo includes a composition with
 * a percussion track and matching DrumPattern data.
 */

import type { Composition, DrumPattern } from 'types';
import { createEmptyPattern, togglePatternStep } from 'music-engine';

// Helper to generate unique IDs
let idCounter = 0;
function genId(prefix: string): string {
  idCounter++;
  return `${prefix}-drum-demo-${Date.now()}-${idCounter}`;
}

/**
 * Create a basic rock beat pattern.
 * - Kick on beats 1 and 3 (steps 0, 8)
 * - Snare on beats 2 and 4 (steps 4, 12)
 * - Hi-hat on every 8th note
 */
function createRockBeatPattern(): DrumPattern {
  let pattern = createEmptyPattern('acoustic', 16, 1);

  // Kick drum on beats 1 and 3
  pattern = togglePatternStep(pattern, 'kick', 0, 100);
  pattern = togglePatternStep(pattern, 'kick', 8, 100);

  // Snare on beats 2 and 4
  pattern = togglePatternStep(pattern, 'snare', 4, 100);
  pattern = togglePatternStep(pattern, 'snare', 12, 100);

  // Hi-hat closed on every 8th note
  for (let i = 0; i < 16; i += 2) {
    pattern = togglePatternStep(pattern, 'hihat-closed', i, 80);
  }

  pattern.name = 'Rock Beat';
  return pattern;
}

/**
 * Create an electronic 808-style pattern.
 * - 808 kick with syncopation (beats 1 and offbeat on step 10)
 * - Snare on backbeat (beats 2 and 4)
 * - Clap layered with snare
 * - Hi-hats with open hat accents
 */
function createElectronicPattern(): DrumPattern {
  let pattern = createEmptyPattern('electronic', 16, 1);

  // 808 kick with syncopation
  pattern = togglePatternStep(pattern, 'kick', 0, 127);
  pattern = togglePatternStep(pattern, 'kick', 10, 90);

  // Snare on backbeat
  pattern = togglePatternStep(pattern, 'snare', 4, 100);
  pattern = togglePatternStep(pattern, 'snare', 12, 100);

  // Clap layered with snare
  pattern = togglePatternStep(pattern, 'clap', 4, 80);
  pattern = togglePatternStep(pattern, 'clap', 12, 80);

  // Hi-hats with open hat accents on beat "&3" and "&4"
  for (let i = 0; i < 16; i += 2) {
    if (i === 6 || i === 14) {
      pattern = togglePatternStep(pattern, 'hihat-open', i, 70);
    } else {
      pattern = togglePatternStep(pattern, 'hihat-closed', i, 60);
    }
  }

  pattern.name = '808 Beat';
  return pattern;
}

export interface DrumDemoResult {
  composition: Composition;
  drumPatterns: Record<string, DrumPattern>;
}

/**
 * Build a demo composition with two drum tracks (acoustic + electronic)
 * and their pre-configured patterns.
 */
export function getDrumPatternDemo(): DrumDemoResult {
  idCounter = 0;

  const acousticTrackId = genId('track');
  const electronicTrackId = genId('track');

  const emptyMeasure = {
    id: genId('measure'),
    number: 1,
    elements: [],
  };

  const composition: Composition = {
    schemaVersion: 1,
    id: genId('composition'),
    title: 'Drum Pattern Demo',
    composer: '',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tempo: 120,
    tracks: [
      {
        id: acousticTrackId,
        name: 'Acoustic Kit',
        instrumentId: 'drum-kit',
        viewMode: 'drum-grid',
        staves: [
          {
            id: genId('stave'),
            clef: 'percussion',
            voices: [{ id: genId('voice'), measures: [{ ...emptyMeasure, id: genId('measure') }] }],
          },
        ],
        parts: [],
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
      },
      {
        id: electronicTrackId,
        name: 'Electronic 808',
        instrumentId: 'drum-kit',
        viewMode: 'drum-grid',
        staves: [
          {
            id: genId('stave'),
            clef: 'percussion',
            voices: [{ id: genId('voice'), measures: [{ ...emptyMeasure, id: genId('measure') }] }],
          },
        ],
        parts: [],
        volume: 1,
        pan: 0,
        muted: false,
        solo: false,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const drumPatterns: Record<string, DrumPattern> = {
    [acousticTrackId]: createRockBeatPattern(),
    [electronicTrackId]: createElectronicPattern(),
  };

  return { composition, drumPatterns };
}
