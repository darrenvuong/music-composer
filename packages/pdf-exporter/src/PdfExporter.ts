import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import {
  PdfExportOptions,
  CompositionMetadata,
  DEFAULT_MARGINS,
  A4_DIMENSIONS,
  LETTER_DIMENSIONS,
} from './types';

/**
 * Convert an SVG element to a PDF document
 *
 * @param svgElement - The SVG element to convert
 * @param options - PDF export options
 * @returns Promise resolving to a PDF Blob
 */
export async function svgToPdf(
  svgElement: SVGElement,
  options: PdfExportOptions = {}
): Promise<Blob> {
  const {
    title,
    composer,
    tempo,
    timeSignature,
    keySignature,
    pageSize = 'a4',
    orientation = 'portrait',
    margins = DEFAULT_MARGINS,
  } = options;

  // Get page dimensions
  const pageDimensions = pageSize === 'a4' ? A4_DIMENSIONS : LETTER_DIMENSIONS;
  const pageWidth = orientation === 'portrait' ? pageDimensions.width : pageDimensions.height;
  const pageHeight = orientation === 'portrait' ? pageDimensions.height : pageDimensions.width;

  // Create PDF document
  const doc = new jsPDF({
    orientation,
    unit: 'pt',
    format: pageSize,
  });

  // Ensure fonts are set for svg2pdf.js
  // svg2pdf looks up fonts by name - using built-in Helvetica which is always available
  // This must be done BEFORE doc.svg() to prevent font lookup errors
  doc.setFont('helvetica', 'normal');

  // Set PDF metadata
  doc.setProperties({
    title: title || 'Sheet Music',
    author: composer || '',
    creator: 'Music Composer App',
  });

  // Calculate content area
  const contentX = margins.left;
  let contentY = margins.top;
  const contentWidth = pageWidth - margins.left - margins.right;
  const contentHeight = pageHeight - margins.top - margins.bottom;

  // Add header if title or composer provided
  if (title || composer) {
    contentY = addHeader(doc, {
      title,
      composer,
      tempo,
      timeSignature,
      keySignature,
      startY: margins.top,
      pageWidth,
    });
    contentY += 20; // Add spacing after header
  }

  // Get SVG dimensions
  const svgRect = getSvgDimensions(svgElement);

  // Calculate scale to fit SVG in content area
  const availableHeight = contentHeight - (contentY - margins.top);
  const scaleX = contentWidth / svgRect.width;
  const scaleY = availableHeight / svgRect.height;
  const scale = Math.min(scaleX, scaleY, 1); // Don't scale up, only down

  // Calculate centered position
  const scaledWidth = svgRect.width * scale;
  const scaledHeight = svgRect.height * scale;
  const centeredX = contentX + (contentWidth - scaledWidth) / 2;

  // Render SVG to PDF using svg2pdf.js
  await doc.svg(svgElement, {
    x: centeredX,
    y: contentY,
    width: scaledWidth,
    height: scaledHeight,
  });

  // Return as Blob
  return doc.output('blob');
}

/**
 * Export sheet music to PDF with formatted metadata header
 *
 * @param svgElement - The SVG element containing the sheet music
 * @param metadata - Composition metadata
 * @returns Promise resolving to a PDF Blob
 */
export async function exportSheetMusicToPdf(
  svgElement: SVGElement,
  metadata: CompositionMetadata
): Promise<Blob> {
  const options: PdfExportOptions = {
    title: metadata.title,
    composer: metadata.composer,
    tempo: metadata.tempo,
    timeSignature: metadata.timeSignature,
    keySignature: metadata.keySignature,
    pageSize: 'a4',
    orientation: 'portrait',
  };

  return svgToPdf(svgElement, options);
}

/**
 * Add header to PDF with title, composer, and metadata
 * @returns The Y position after the header
 */
function addHeader(
  doc: jsPDF,
  options: {
    title?: string;
    composer?: string;
    tempo?: number;
    timeSignature?: { numerator: number; denominator: number };
    keySignature?: string;
    startY: number;
    pageWidth: number;
  }
): number {
  const { title, composer, tempo, timeSignature, keySignature, startY, pageWidth } = options;
  let currentY = startY;
  const centerX = pageWidth / 2;

  // Title - centered, larger font
  if (title) {
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text(title, centerX, currentY, { align: 'center' });
    currentY += 30;
  }

  // Composer - right-aligned, smaller font
  if (composer) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'italic');
    doc.text(composer, pageWidth - 72, currentY, { align: 'right' });
    currentY += 20;
  }

  // Metadata line (tempo, time signature, key signature)
  const metadataParts: string[] = [];

  if (tempo) {
    metadataParts.push(`Tempo: ${tempo} BPM`);
  }

  if (timeSignature) {
    metadataParts.push(`Time: ${timeSignature.numerator}/${timeSignature.denominator}`);
  }

  if (keySignature) {
    metadataParts.push(`Key: ${keySignature}`);
  }

  if (metadataParts.length > 0) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(metadataParts.join('  |  '), centerX, currentY, { align: 'center' });
    currentY += 15;
  }

  return currentY;
}

/**
 * Get SVG dimensions from viewBox or width/height attributes
 */
function getSvgDimensions(svg: SVGElement): { width: number; height: number } {
  // Try viewBox first
  const viewBox = svg.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.split(/\s+|,/).map(Number);
    if (parts.length === 4) {
      return { width: parts[2], height: parts[3] };
    }
  }

  // Fall back to width/height attributes
  const width = parseFloat(svg.getAttribute('width') || '0');
  const height = parseFloat(svg.getAttribute('height') || '0');

  if (width > 0 && height > 0) {
    return { width, height };
  }

  // Default fallback (A4 content area)
  return { width: 451, height: 697 };
}
