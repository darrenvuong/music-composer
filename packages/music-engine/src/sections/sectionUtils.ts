import type { Section, Arrangement, TimeSignature } from 'types';

/**
 * Calculate total duration of arrangement in beats.
 */
export function calculateArrangementDuration(
  arrangement: Arrangement,
  sections: Section[],
  timeSignature: TimeSignature
): number {
  if (arrangement.blocks.length === 0) return 0;

  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);

  let maxEnd = 0;
  for (const block of arrangement.blocks) {
    const section = sectionMap.get(block.sectionId);
    if (!section) continue;

    const blockDuration = section.lengthMeasures * beatsPerMeasure;
    const blockEnd = block.positionBeats + blockDuration;
    maxEnd = Math.max(maxEnd, blockEnd);
  }

  return maxEnd;
}

/**
 * Get section by ID.
 */
export function getSectionById(sections: Section[], id: string): Section | undefined {
  return sections.find((s) => s.id === id);
}

/**
 * Calculate the beat position where a section's content starts.
 */
export function sectionContentStartBeat(section: Section, timeSignature: TimeSignature): number {
  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);
  return section.startMeasure * beatsPerMeasure;
}

/**
 * Flatten arrangement to a linear sequence of measure references.
 * Returns array of { sourceMeasure, transpose } for playback.
 *
 * Each entry maps an output measure to a source measure in the composition.
 */
export function flattenArrangement(
  arrangement: Arrangement,
  sections: Section[],
  timeSignature: TimeSignature
): Array<{ sourceMeasure: number; transpose: number }> {
  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);
  const sectionMap = new Map(sections.map((s) => [s.id, s]));

  // Build list of all block ranges with their source mapping
  const result: Array<{ sourceMeasure: number; transpose: number }> = [];

  // Sort blocks by position
  const sortedBlocks = [...arrangement.blocks].sort((a, b) => a.positionBeats - b.positionBeats);

  for (const block of sortedBlocks) {
    const section = sectionMap.get(block.sectionId);
    if (!section) continue;

    const startOutputMeasure = Math.floor(block.positionBeats / beatsPerMeasure);
    const transpose = block.transpose || 0;

    for (let i = 0; i < section.lengthMeasures; i++) {
      const outputIndex = startOutputMeasure + i;
      // Extend result array if needed
      while (result.length <= outputIndex) {
        result.push({ sourceMeasure: result.length, transpose: 0 });
      }
      result[outputIndex] = {
        sourceMeasure: section.startMeasure + i,
        transpose,
      };
    }
  }

  return result;
}

/**
 * Default section colors for UI.
 */
export const SECTION_COLORS = [
  '#4a9eff', // Blue - Verse
  '#ff6b6b', // Red - Chorus
  '#4ecdc4', // Teal - Bridge
  '#ffe66d', // Yellow - Intro
  '#95e1d3', // Mint - Outro
  '#f38181', // Coral - Pre-chorus
  '#aa96da', // Purple - Solo
  '#fcbad3', // Pink - Breakdown
];

/**
 * Get next available section color.
 */
export function getNextSectionColor(existingSections: Section[]): string {
  const usedColors = new Set(existingSections.map((s) => s.color));
  for (const color of SECTION_COLORS) {
    if (!usedColors.has(color)) return color;
  }
  return SECTION_COLORS[0]; // Fallback to first color
}
