import {
  BACKEND_INSTRUMENT_MAP,
  getBackendInstrumentMapping,
  resolveInstrumentSfzPath,
  getRequiredLibraries,
  BackendInstrumentMapping,
} from '../instrumentMapping';

/**
 * All 128 GM frontend instrument IDs (matching SOUNDFONT_MAP keys in
 * audio-bridge/instrumentLoader.ts) plus drum-kit.
 */
const ALL_FRONTEND_INSTRUMENT_IDS: string[] = [
  // GM 0-7: Piano
  'piano', 'bright-piano', 'electric-grand-piano', 'honky-tonk-piano',
  'electric-piano-1', 'electric-piano-2', 'harpsichord', 'clavinet',
  // GM 8-15: Chromatic Percussion
  'celesta', 'glockenspiel', 'music-box', 'vibraphone',
  'marimba', 'xylophone', 'tubular-bells', 'dulcimer',
  // GM 16-23: Organ
  'drawbar-organ', 'percussive-organ', 'rock-organ', 'pipe-organ',
  'reed-organ', 'accordion', 'harmonica', 'tango-accordion',
  // GM 24-31: Guitar
  'acoustic-guitar-nylon', 'acoustic-guitar-steel', 'electric-guitar-jazz',
  'electric-guitar-clean', 'electric-guitar-muted', 'overdriven-guitar',
  'distortion-guitar', 'guitar-harmonics',
  // GM 32-39: Bass
  'acoustic-bass', 'electric-bass', 'electric-bass-pick', 'fretless-bass',
  'slap-bass-1', 'slap-bass-2', 'synth-bass-1', 'synth-bass-2',
  // GM 40-47: Strings
  'violin', 'viola', 'cello', 'contrabass',
  'tremolo-strings', 'pizzicato-strings', 'harp', 'timpani',
  // GM 48-55: Ensemble
  'string-ensemble-1', 'string-ensemble-2', 'synth-strings-1', 'synth-strings-2',
  'choir-aahs', 'voice-oohs', 'synth-choir', 'orchestra-hit',
  // GM 56-63: Brass
  'trumpet', 'trombone', 'tuba', 'muted-trumpet',
  'french-horn', 'brass-section', 'synth-brass-1', 'synth-brass-2',
  // GM 64-71: Reed
  'soprano-sax', 'alto-saxophone', 'tenor-saxophone', 'baritone-sax',
  'oboe', 'english-horn', 'bassoon', 'clarinet',
  // GM 72-79: Pipe
  'piccolo', 'flute', 'recorder', 'pan-flute',
  'blown-bottle', 'shakuhachi', 'whistle', 'ocarina',
  // GM 80-87: Synth Lead
  'lead-square', 'lead-sawtooth', 'lead-calliope', 'lead-chiff',
  'lead-charang', 'lead-voice', 'lead-fifths', 'lead-bass-lead',
  // GM 88-95: Synth Pad
  'pad-new-age', 'pad-warm', 'pad-polysynth', 'pad-choir',
  'pad-bowed', 'pad-metallic', 'pad-halo', 'pad-sweep',
  // GM 96-103: Synth Effects
  'fx-rain', 'fx-soundtrack', 'fx-crystal', 'fx-atmosphere',
  'fx-brightness', 'fx-goblins', 'fx-echoes', 'fx-sci-fi',
  // GM 104-111: Ethnic
  'sitar', 'banjo', 'shamisen', 'koto',
  'kalimba', 'bagpipe', 'fiddle', 'shanai',
  // GM 112-119: Percussive
  'tinkle-bell', 'agogo', 'steel-drums', 'woodblock',
  'taiko-drum', 'melodic-tom', 'synth-drum', 'reverse-cymbal',
  // GM 120-127: Sound Effects
  'guitar-fret-noise', 'breath-noise', 'seashore', 'bird-tweet',
  'telephone-ring', 'helicopter', 'applause', 'gunshot',
  // Non-GM
  'drum-kit',
];

describe('instrumentMapping', () => {
  // -----------------------------------------------------------------------
  // 1. All 128 GM instruments + drum-kit have a mapping
  // -----------------------------------------------------------------------
  describe('all frontend instrument IDs have a mapping', () => {
    it('covers all 128 GM instruments plus drum-kit (129 total)', () => {
      expect(ALL_FRONTEND_INSTRUMENT_IDS.length).toBe(129);
    });

    it.each(ALL_FRONTEND_INSTRUMENT_IDS)(
      '%s has a valid backend mapping',
      (instrumentId) => {
        const mapping = getBackendInstrumentMapping(instrumentId);
        expect(mapping).toBeDefined();
        expect(mapping.sfzRelativePath).toBeTruthy();
        expect(mapping.sfzRelativePath.length).toBeGreaterThan(0);
        expect(mapping.library).toBeTruthy();
        expect(mapping.library.length).toBeGreaterThan(0);
        expect(typeof mapping.gain).toBe('number');
        expect(mapping.gain).toBeGreaterThan(0);
      }
    );
  });

  // -----------------------------------------------------------------------
  // 2. Piano maps to Salamander
  // -----------------------------------------------------------------------
  describe('piano maps to Salamander', () => {
    it('sfzRelativePath contains Salamander', () => {
      const mapping = getBackendInstrumentMapping('piano');
      expect(mapping.sfzRelativePath).toContain('Salamander');
    });

    it('library is salamander', () => {
      const mapping = getBackendInstrumentMapping('piano');
      expect(mapping.library).toBe('salamander');
    });
  });

  // -----------------------------------------------------------------------
  // 3. VPO instruments map correctly
  // -----------------------------------------------------------------------
  describe('VPO instruments map correctly', () => {
    const vpoInstruments = ['violin', 'flute', 'trumpet', 'cello'];

    it.each(vpoInstruments)(
      '%s maps to VPO library with vpo/ path',
      (instrumentId) => {
        const mapping = getBackendInstrumentMapping(instrumentId);
        expect(mapping.library).toBe('vpo');
        expect(mapping.sfzRelativePath).toContain('vpo/');
      }
    );
  });

  // -----------------------------------------------------------------------
  // 4. VCSL instruments map correctly
  // -----------------------------------------------------------------------
  describe('VCSL instruments map correctly', () => {
    const vcslInstruments = ['harpsichord', 'timpani', 'xylophone'];

    it.each(vcslInstruments)(
      '%s maps to VCSL library with vcsl/ path',
      (instrumentId) => {
        const mapping = getBackendInstrumentMapping(instrumentId);
        expect(mapping.library).toBe('vcsl');
        expect(mapping.sfzRelativePath).toContain('vcsl/');
      }
    );
  });

  // -----------------------------------------------------------------------
  // 5. Discord GM Bank instruments map correctly
  // -----------------------------------------------------------------------
  describe('Discord GM Bank instruments map correctly', () => {
    const discordGmInstruments = ['bright-piano', 'lead-sawtooth', 'fx-rain'];

    it.each(discordGmInstruments)(
      '%s maps to discord-gm library with discord-gm/ path',
      (instrumentId) => {
        const mapping = getBackendInstrumentMapping(instrumentId);
        expect(mapping.library).toBe('discord-gm');
        expect(mapping.sfzRelativePath).toContain('discord-gm/');
      }
    );
  });

  // -----------------------------------------------------------------------
  // 6. Unknown instrument defaults to piano
  // -----------------------------------------------------------------------
  describe('unknown instrument defaults to piano', () => {
    it('returns piano mapping for nonexistent instrument', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      const mapping = getBackendInstrumentMapping('nonexistent');
      expect(mapping.sfzRelativePath).toContain('Salamander');
      expect(mapping.library).toBe('salamander');
      consoleSpy.mockRestore();
    });

    it('logs a warning for unknown instruments', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      getBackendInstrumentMapping('not-a-real-instrument');
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unknown instrument')
      );
      consoleSpy.mockRestore();
    });
  });

  // -----------------------------------------------------------------------
  // 7. All mappings have positive gain values
  // -----------------------------------------------------------------------
  describe('all mappings have positive gain values', () => {
    const mapEntries = Object.entries(BACKEND_INSTRUMENT_MAP);

    it.each(mapEntries)(
      '%s has positive gain',
      (id: string, mapping: BackendInstrumentMapping) => {
        expect(typeof mapping.gain).toBe('number');
        expect(mapping.gain).toBeGreaterThan(0);
      }
    );
  });

  // -----------------------------------------------------------------------
  // 8. All SFZ paths end with .sfz
  // -----------------------------------------------------------------------
  describe('all SFZ paths end with .sfz', () => {
    const mapEntries = Object.entries(BACKEND_INSTRUMENT_MAP);

    it.each(mapEntries)(
      '%s has .sfz file extension',
      (id: string, mapping: BackendInstrumentMapping) => {
        expect(mapping.sfzRelativePath).toMatch(/\.sfz$/);
      }
    );
  });

  // -----------------------------------------------------------------------
  // 9. getRequiredLibraries returns correct set
  // -----------------------------------------------------------------------
  describe('getRequiredLibraries', () => {
    it('returns correct library set for mixed instruments', () => {
      const libraries = getRequiredLibraries(['piano', 'violin', 'bright-piano']);
      expect(libraries).toEqual(new Set(['salamander', 'vpo', 'discord-gm']));
    });

    it('deduplicates libraries from same source', () => {
      const libraries = getRequiredLibraries(['violin', 'flute', 'trumpet']);
      expect(libraries).toEqual(new Set(['vpo']));
      expect(libraries.size).toBe(1);
    });

    it('returns empty set for empty input', () => {
      const libraries = getRequiredLibraries([]);
      expect(libraries.size).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // 10. resolveInstrumentSfzPath builds correct path
  // -----------------------------------------------------------------------
  describe('resolveInstrumentSfzPath', () => {
    it('builds correct absolute path for piano', () => {
      const result = resolveInstrumentSfzPath('piano', '/app/soundfonts');
      expect(result).toMatch(/^\/app\/soundfonts\//);
      expect(result).toContain('Salamander');
      expect(result).toMatch(/\.sfz$/);
    });

    it('builds correct path for VPO instrument', () => {
      const result = resolveInstrumentSfzPath('violin', '/opt/sf');
      expect(result).toMatch(/^\/opt\/sf\//);
      expect(result).toContain('vpo/');
    });

    it('uses piano for unknown instrument', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      const result = resolveInstrumentSfzPath('nonexistent', '/app/soundfonts');
      expect(result).toContain('Salamander');
      consoleSpy.mockRestore();
    });
  });

  // -----------------------------------------------------------------------
  // Map completeness cross-check
  // -----------------------------------------------------------------------
  describe('map completeness', () => {
    it('BACKEND_INSTRUMENT_MAP has exactly 129 entries', () => {
      expect(Object.keys(BACKEND_INSTRUMENT_MAP).length).toBe(129);
    });

    it('every frontend instrument ID exists as a key in BACKEND_INSTRUMENT_MAP', () => {
      for (const id of ALL_FRONTEND_INSTRUMENT_IDS) {
        expect(BACKEND_INSTRUMENT_MAP).toHaveProperty(id);
      }
    });
  });
});
