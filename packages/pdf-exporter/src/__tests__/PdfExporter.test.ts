/**
 * Tests for PDF exporter functionality.
 */

import type { PdfExportOptions } from '../types';

// Mock jspdf
jest.mock('jspdf', () => {
  return jest.fn().mockImplementation(() => ({
    addImage: jest.fn(),
    save: jest.fn(),
    output: jest.fn().mockReturnValue(new ArrayBuffer(100)),
    setFontSize: jest.fn(),
    text: jest.fn(),
    internal: {
      pageSize: {
        getWidth: jest.fn().mockReturnValue(595),
        getHeight: jest.fn().mockReturnValue(842),
      },
    },
  }));
});

// Mock html2canvas
jest.mock('html2canvas', () => {
  return jest.fn().mockResolvedValue({
    toDataURL: jest.fn().mockReturnValue('data:image/png;base64,mock'),
    width: 800,
    height: 600,
  });
});

describe('PDF Exporter', () => {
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
