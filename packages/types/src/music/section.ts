/**
 * A named section of the composition (e.g., Verse, Chorus, Bridge).
 *
 * Sections define reusable parts of a song by referencing a range of measures.
 * They can be arranged on a timeline to build the full song structure.
 *
 * Example: Define "Chorus" as measures 9-16, then place it multiple times
 * in the arrangement for the typical pop song structure.
 */
export interface Section {
  id: string;
  /** Display name (e.g., "Verse 1", "Chorus", "Bridge") */
  name: string;
  /** User-chosen color for UI display (hex string, e.g., "#FF5733") */
  color: string;
  /** Starting measure index (0-based) */
  startMeasure: number;
  /** Number of measures in this section */
  lengthMeasures: number;
}

/**
 * A positioned instance of a section in the arrangement timeline.
 *
 * Multiple blocks can reference the same section, enabling reuse.
 * For example, you can place the same "Chorus" section at multiple
 * positions in the arrangement.
 */
export interface ArrangementBlock {
  id: string;
  /** Reference to Section.id */
  sectionId: string;
  /** Position in beats from start of arrangement */
  positionBeats: number;
  /** Optional transposition for this instance (semitones, e.g., 2 for up a whole step) */
  transpose?: number;
}

/**
 * The arrangement defines how sections are positioned on a timeline.
 *
 * This is the "big picture" view of song structure. While sections define
 * the content (what notes are in each part), the arrangement defines the
 * structure (how those parts are ordered and repeated).
 *
 * Example arrangement for a simple pop song:
 * - Intro (0 beats)
 * - Verse 1 (32 beats)
 * - Chorus (64 beats)
 * - Verse 2 (96 beats)
 * - Chorus (128 beats)
 * - Bridge (160 beats)
 * - Chorus (192 beats, transposed +2)
 * - Outro (224 beats)
 */
export interface Arrangement {
  /** Ordered list of section placements */
  blocks: ArrangementBlock[];
  /** Optional loop region start (in beats) for playback looping */
  loopStart?: number;
  /** Optional loop region end (in beats) for playback looping */
  loopEnd?: number;
}
