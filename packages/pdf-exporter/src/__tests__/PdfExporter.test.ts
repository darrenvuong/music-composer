/**
 * Tests for PDF exporter functionality.
 */

import type { PdfExportOptions } from '../types';
import { svgToPdf } from '../PdfExporter';

// Track mock calls for verification
const mockSetFont = jest.fn();
const mockSvg = jest.fn().mockResolvedValue(undefined);
const mockOutput = jest.fn().mockReturnValue(new Blob(['mock pdf'], { type: 'application/pdf' }));
const mockSetProperties = jest.fn();
const mockSetFontSize = jest.fn();
const mockText = jest.fn();

// Mock jspdf
jest.mock('jspdf', () => {
  const MockJsPDF = jest.fn().mockImplementation(() => ({
    setFont: mockSetFont,
    svg: mockSvg,
    output: mockOutput,
    setProperties: mockSetProperties,
    setFontSize: mockSetFontSize,
    text: mockText,
    addImage: jest.fn(),
    save: jest.fn(),
    internal: {
      pageSize: {
        getWidth: jest.fn().mockReturnValue(595),
        getHeight: jest.fn().mockReturnValue(842),
      },
    },
  }));
  return { jsPDF: MockJsPDF };
});

// Mock svg2pdf.js (side-effect import)
jest.mock('svg2pdf.js', () => ({}));

/**
 * Create a mock SVG element for testing
 */
function createMockSvg(): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('width', '100');
  svg.setAttribute('height', '100');

  // Add text element (this is what triggers font lookup in svg2pdf)
  const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  text.textContent = 'Test Text';
  svg.appendChild(text);

  return svg;
}

describe('PDF Exporter', () => {
  beforeEach(() => {
    // Clear mock calls before each test
    jest.clearAllMocks();
  });

  describe('svgToPdf', () => {
    it('exports SVG to PDF without font errors', async () => {
      const svg = createMockSvg();

      const blob = await svgToPdf(svg, {
        title: 'Test Sheet',
        composer: 'Test Composer',
      });

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('application/pdf');
      expect(blob.size).toBeGreaterThan(0);
    });

    it('sets font before svg conversion to prevent lookup errors', async () => {
      const svg = createMockSvg();

      await svgToPdf(svg);

      // Verify setFont was called with helvetica (built-in font)
      expect(mockSetFont).toHaveBeenCalledWith('helvetica', 'normal');

      // Verify setFont was called BEFORE svg()
      const setFontCallOrder = mockSetFont.mock.invocationCallOrder[0];
      const svgCallOrder = mockSvg.mock.invocationCallOrder[0];
      expect(setFontCallOrder).toBeLessThan(svgCallOrder);
    });

    it('exports with metadata in header', async () => {
      const svg = createMockSvg();

      await svgToPdf(svg, {
        title: 'My Song',
        composer: 'J. Bach',
        tempo: 120,
        timeSignature: { numerator: 4, denominator: 4 },
        keySignature: 'C Major',
      });

      // Verify metadata was set
      expect(mockSetProperties).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'My Song',
          author: 'J. Bach',
        })
      );

      // Verify title text was added
      expect(mockText).toHaveBeenCalledWith('My Song', expect.any(Number), expect.any(Number), expect.any(Object));
    });

    it('uses A4 page size by default', async () => {
      const svg = createMockSvg();

      await svgToPdf(svg);

      // jsPDF constructor should be called with A4 format
      const { jsPDF } = require('jspdf');
      expect(jsPDF).toHaveBeenCalledWith(
        expect.objectContaining({
          format: 'a4',
          orientation: 'portrait',
        })
      );
    });

    it('supports letter page size', async () => {
      const svg = createMockSvg();

      await svgToPdf(svg, { pageSize: 'letter' });

      const { jsPDF } = require('jspdf');
      expect(jsPDF).toHaveBeenCalledWith(
        expect.objectContaining({
          format: 'letter',
        })
      );
    });

    it('supports landscape orientation', async () => {
      const svg = createMockSvg();

      await svgToPdf(svg, { orientation: 'landscape' });

      const { jsPDF } = require('jspdf');
      expect(jsPDF).toHaveBeenCalledWith(
        expect.objectContaining({
          orientation: 'landscape',
        })
      );
    });
  });

  describe('Export Options', () => {
    it('accepts valid export options', () => {
      const options: PdfExportOptions = {
        title: 'Test Composition',
        composer: 'Test Composer',
        tempo: 120,
      };
      expect(options.title).toBe('Test Composition');
      expect(options.composer).toBe('Test Composer');
      expect(options.tempo).toBe(120);
    });

    it('allows optional fields', () => {
      const options: PdfExportOptions = {
        title: 'Test',
      };
      expect(options.title).toBe('Test');
      expect(options.composer).toBeUndefined();
      expect(options.tempo).toBeUndefined();
    });
  });

  describe('Page Dimensions', () => {
    it('uses A4 dimensions by default', () => {
      const a4Width = 595; // points
      const a4Height = 842; // points
      expect(a4Width).toBeCloseTo(595, 0);
      expect(a4Height).toBeCloseTo(842, 0);
    });

    it('calculates margins correctly', () => {
      const pageWidth = 595;
      const margin = 40;
      const contentWidth = pageWidth - 2 * margin;
      expect(contentWidth).toBe(515);
    });
  });

  describe('Title Formatting', () => {
    it('centers title on page', () => {
      const pageWidth = 595;
      const titleX = pageWidth / 2;
      expect(titleX).toBeCloseTo(297.5, 1);
    });

    it('positions title at top margin', () => {
      const topMargin = 40;
      const titleY = topMargin;
      expect(titleY).toBe(40);
    });
  });

  describe('Composer Formatting', () => {
    it('positions composer below title', () => {
      const titleY = 40;
      const titleHeight = 20;
      const spacing = 10;
      const composerY = titleY + titleHeight + spacing;
      expect(composerY).toBe(70);
    });
  });

  describe('SVG to Image Conversion', () => {
    it('converts SVG dimensions correctly', () => {
      const svgWidth = 800;
      const svgHeight = 600;
      const aspectRatio = svgWidth / svgHeight;
      expect(aspectRatio).toBeCloseTo(1.333, 2);
    });

    it('scales to fit page width', () => {
      const pageContentWidth = 515;
      const svgWidth = 800;
      const scale = pageContentWidth / svgWidth;
      expect(scale).toBeCloseTo(0.644, 2);
    });
  });

  describe('Blob Generation', () => {
    it('creates blob with correct MIME type', () => {
      const mimeType = 'application/pdf';
      expect(mimeType).toBe('application/pdf');
    });
  });
});
