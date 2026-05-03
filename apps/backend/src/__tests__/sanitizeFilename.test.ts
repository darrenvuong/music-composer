import { sanitizeFilename } from '../services/exportService';

describe('sanitizeFilename', () => {
  it('preserves alphanumeric, spaces (as underscores), and hyphens', () => {
    expect(sanitizeFilename('My Composition-1', 'mp3')).toBe('My_Composition-1.mp3');
  });

  it('strips characters outside the safe set', () => {
    expect(sanitizeFilename('Hello/World!?', 'wav')).toBe('HelloWorld.wav');
  });

  it('collapses runs of whitespace to a single underscore', () => {
    expect(sanitizeFilename('Big   Spaces  Here', 'mp3')).toBe(
      'Big_Spaces_Here.mp3'
    );
  });

  it('truncates to 50 characters before adding the extension', () => {
    const longTitle = 'A'.repeat(100);
    const result = sanitizeFilename(longTitle, 'wav');
    // 50 As + ".wav"
    expect(result).toBe('A'.repeat(50) + '.wav');
  });

  it('falls back to "composition" when sanitization wipes out everything', () => {
    expect(sanitizeFilename('!!!', 'mp3')).toBe('composition.mp3');
    expect(sanitizeFilename('', 'mp3')).toBe('composition.mp3');
  });
});
