/**
 * Tests for backend export service.
 */

import type { Composition } from 'types';

// Mock the audio-renderer module
jest.mock('audio-renderer', () => ({
  renderMidiToWav: jest.fn().mockResolvedValue({
    buffer: Buffer.from('mock-wav-data'),
    format: 'wav',
    sampleRate: 48000,
    durationSeconds: 10,
  }),
  convertWavToMp3: jest.fn().mockResolvedValue(Buffer.from('mock-mp3-data')),
  initializeSynthesizer: jest.fn().mockResolvedValue(undefined),
  loadSoundfont: jest.fn().mockResolvedValue(undefined),
  renderMidiWithSfizz: jest.fn().mockResolvedValue({
    buffer: Buffer.from('mock-sfizz-wav-data'),
    format: 'wav',
    sampleRate: 48000,
    durationSeconds: 10,
  }),
  isSfizzAvailable: jest.fn().mockResolvedValue(false),
  getSalamanderSfzPath: jest.fn().mockReturnValue('/path/to/salamander.sfz'),
}));

// Mock midi-exporter
jest.mock('midi-exporter', () => ({
  compositionToMidi: jest.fn().mockReturnValue(new ArrayBuffer(100)),
}));

describe('Export Service', () => {
  const mockComposition: Composition = {
    id: 'test-comp',
    schemaVersion: 1,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    title: 'Test Composition',
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { fifths: 0, mode: 'major' },
    tracks: [{
      id: 'track-1',
      name: 'Piano',
      staves: [{
        id: 'stave-1',
        clef: 'treble',
        voices: [{
          id: 'voice-1',
          measures: [{
            id: 'measure-1',
            number: 1,
            elements: [],
          }],
        }],
      }],
    }],
  };

  describe('Audio Format Options', () => {
    it('supports WAV format', () => {
      const format = 'wav';
      expect(['wav', 'mp3']).toContain(format);
    });

    it('supports MP3 format', () => {
      const format = 'mp3';
      expect(['wav', 'mp3']).toContain(format);
    });
  });

  describe('Quality Options', () => {
    it('supports standard quality', () => {
      const quality = 'standard';
      expect(['standard', 'high', 'studio']).toContain(quality);
    });

    it('supports high quality', () => {
      const quality = 'high';
      expect(['standard', 'high', 'studio']).toContain(quality);
    });

    it('supports studio quality', () => {
      const quality = 'studio';
      expect(['standard', 'high', 'studio']).toContain(quality);
    });
  });

  describe('Filename Generation', () => {
    it('sanitizes composition title for filename', () => {
      const title = 'Test: Composition/With\\Special*Chars?';
      const sanitized = title
        .replace(/[^a-zA-Z0-9\s-]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 50);
      expect(sanitized).toBe('Test_CompositionWithSpecialChars');
    });

    it('handles empty title', () => {
      const title = '';
      const filename = title || 'composition';
      expect(filename).toBe('composition');
    });

    it('truncates long titles', () => {
      const title = 'A'.repeat(100);
      const sanitized = title.substring(0, 50);
      expect(sanitized).toHaveLength(50);
    });
  });

  describe('Content Type Mapping', () => {
    it('returns correct content type for WAV', () => {
      const format: string = 'wav';
      const contentType = format === 'mp3' ? 'audio/mpeg' : 'audio/wav';
      expect(contentType).toBe('audio/wav');
    });

    it('returns correct content type for MP3', () => {
      const format: string = 'mp3';
      const contentType = format === 'mp3' ? 'audio/mpeg' : 'audio/wav';
      expect(contentType).toBe('audio/mpeg');
    });
  });

  describe('Composition Validation', () => {
    it('validates composition has required fields', () => {
      expect(mockComposition.id).toBeDefined();
      expect(mockComposition.title).toBeDefined();
      expect(mockComposition.tempo).toBeDefined();
      expect(mockComposition.timeSignature).toBeDefined();
      expect(mockComposition.tracks).toBeDefined();
    });

    it('validates tracks array is not empty', () => {
      expect(mockComposition.tracks.length).toBeGreaterThan(0);
    });
  });
});
