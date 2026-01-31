/**
 * PDF export options for sheet music rendering
 */
export interface PdfExportOptions {
  /** Title of the composition */
  title?: string;
  /** Composer name */
  composer?: string;
  /** Tempo in BPM */
  tempo?: number;
  /** Time signature */
  timeSignature?: {
    numerator: number;
    denominator: number;
  };
  /** Key signature display string (e.g., "C major", "G major") */
  keySignature?: string;
  /** Page size, defaults to 'a4' */
  pageSize?: 'a4' | 'letter';
  /** Page orientation, defaults to 'portrait' */
  orientation?: 'portrait' | 'landscape';
  /** Page margins in points */
  margins?: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}

/**
 * Metadata for a composition used in PDF export
 */
export interface CompositionMetadata {
  /** Title of the composition */
  title: string;
  /** Composer name */
  composer?: string;
  /** Tempo in BPM */
  tempo?: number;
  /** Time signature */
  timeSignature?: {
    numerator: number;
    denominator: number;
  };
  /** Key signature display string */
  keySignature?: string;
}

/**
 * Default margins for A4 page in points
 */
export const DEFAULT_MARGINS = {
  top: 72, // 1 inch
  bottom: 72,
  left: 72,
  right: 72,
};

/**
 * A4 page dimensions in points (72 points per inch)
 */
export const A4_DIMENSIONS = {
  width: 595.28, // 210mm
  height: 841.89, // 297mm
};

/**
 * Letter page dimensions in points
 */
export const LETTER_DIMENSIONS = {
  width: 612, // 8.5 inches
  height: 792, // 11 inches
};
