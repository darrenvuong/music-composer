import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import opentype from 'opentype.js';
import {
  PdfExportOptions,
  CompositionMetadata,
  DEFAULT_MARGINS,
  A4_DIMENSIONS,
  LETTER_DIMENSIONS,
} from './types';

// Cache for loaded fonts
let bravuraFont: opentype.Font | null = null;
let fontLoadPromise: Promise<opentype.Font> | null = null;

/**
 * Load the Bravura music font for text-to-path conversion.
 * Uses a singleton pattern to avoid reloading.
 */
async function loadBravuraFont(): Promise<opentype.Font> {
  if (bravuraFont) return bravuraFont;

  if (fontLoadPromise) return fontLoadPromise;

  fontLoadPromise = opentype.load('/fonts/Bravura.otf').then(font => {
    bravuraFont = font;
    return font;
  });

  return fontLoadPromise;
}

/**
 * Get the computed font-family for an element, checking ancestors if needed.
 */
function getInheritedFontFamily(element: Element): string {
  // Check direct attribute
  let fontFamily = element.getAttribute('font-family');
  if (fontFamily) return fontFamily;

  // Check style attribute
  const style = element.getAttribute('style');
  if (style) {
    const match = style.match(/font-family:\s*([^;]+)/i);
    if (match) return match[1];
  }

  // Check ancestors
  let parent = element.parentElement;
  while (parent) {
    fontFamily = parent.getAttribute('font-family');
    if (fontFamily) return fontFamily;

    const parentStyle = parent.getAttribute('style');
    if (parentStyle) {
      const match = parentStyle.match(/font-family:\s*([^;]+)/i);
      if (match) return match[1];
    }

    parent = parent.parentElement;
  }

  return '';
}

/**
 * Convert text elements using Bravura font to SVG paths.
 * This ensures music glyphs render correctly in PDF regardless of font availability.
 *
 * @param svg - SVG element to process (will be cloned, not modified)
 * @returns Cloned SVG with Bravura text converted to paths
 */
async function convertBravuraTextToPaths(svg: SVGElement): Promise<SVGElement> {
  // Clone the SVG to avoid modifying the original
  const clonedSvg = svg.cloneNode(true) as SVGElement;

  // Find all text elements
  const textElements = clonedSvg.querySelectorAll('text');
  if (textElements.length === 0) return clonedSvg;

  // Check if any use Bravura font (including inherited from parent groups)
  const bravuraTexts = Array.from(textElements).filter(text => {
    const fontFamily = getInheritedFontFamily(text);
    return fontFamily.toLowerCase().includes('bravura');
  });

  console.log(`[PDF Export] Found ${textElements.length} text elements, ${bravuraTexts.length} use Bravura font`);

  if (bravuraTexts.length === 0) return clonedSvg;

  // Load font
  let font: opentype.Font;
  try {
    font = await loadBravuraFont();
  } catch (error) {
    console.warn('Failed to load Bravura font for PDF export, music glyphs may not render:', error);
    return clonedSvg;
  }

  // Convert each Bravura text element to path
  for (const textEl of bravuraTexts) {
    const text = textEl.textContent || '';
    if (!text) continue;

    // Get position and styling
    const x = parseFloat(textEl.getAttribute('x') || '0');
    const y = parseFloat(textEl.getAttribute('y') || '0');

    // Get font-size, checking inherited values
    let fontSizeStr = textEl.getAttribute('font-size');
    if (!fontSizeStr) {
      // Check ancestors for font-size
      let parent = textEl.parentElement;
      while (parent && !fontSizeStr) {
        fontSizeStr = parent.getAttribute('font-size');
        parent = parent.parentElement;
      }
    }
    // Parse font-size, handling 'pt' suffix
    const fontSize = parseFloat((fontSizeStr || '40').replace('pt', ''));

    // Get fill color, checking inherited values
    let fill = textEl.getAttribute('fill');
    if (!fill) {
      let parent = textEl.parentElement;
      while (parent && !fill) {
        fill = parent.getAttribute('fill');
        parent = parent.parentElement;
      }
    }
    fill = fill || 'black';

    const transform = textEl.getAttribute('transform') || '';

    // Get the SVG path for the text
    const path = font.getPath(text, x, y, fontSize);
    const pathData = path.toPathData(2);

    // Create path element
    const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathEl.setAttribute('d', pathData);
    pathEl.setAttribute('fill', fill);
    if (transform) {
      pathEl.setAttribute('transform', transform);
    }

    // Copy relevant attributes
    const opacity = textEl.getAttribute('opacity') || textEl.style.opacity;
    if (opacity) pathEl.setAttribute('opacity', opacity);

    const fillOpacity = textEl.getAttribute('fill-opacity');
    if (fillOpacity) pathEl.setAttribute('fill-opacity', fillOpacity);

    // Replace text with path
    textEl.parentNode?.replaceChild(pathEl, textEl);
  }

  return clonedSvg;
}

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
  // Note: contentHeight is calculated but reserved for future multi-page support
  const _contentHeight = pageHeight - margins.top - margins.bottom;
  void _contentHeight; // Suppress unused variable warning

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
  // For sheet music, prioritize filling the page width
  const scaleX = contentWidth / svgRect.width;
  // Use width-based scaling for sheet music - fill the page width
  const scale = scaleX;

  // Calculate centered position
  const scaledWidth = svgRect.width * scale;
  const scaledHeight = svgRect.height * scale;
  const centeredX = contentX + (contentWidth - scaledWidth) / 2;

  // Convert Bravura music font text to paths for proper rendering
  // svg2pdf.js doesn't have access to the Bravura font, so we convert
  // music glyphs to SVG paths which render correctly in any PDF viewer
  const processedSvg = await convertBravuraTextToPaths(svgElement);

  // Render SVG to PDF using svg2pdf.js
  await doc.svg(processedSvg, {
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
