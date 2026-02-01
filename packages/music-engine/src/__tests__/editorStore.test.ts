import { useEditorStore } from '../store/editorStore';
import { ChordType } from '../constants';

// Helper to get fresh store state
const getState = () => useEditorStore.getState();
const setState = (state: Partial<ReturnType<typeof getState>>) =>
  useEditorStore.setState(state);

// Reset store before each test
beforeEach(() => {
  getState().reset();
});

describe('Editor Store', () => {
  describe('Duration Selection', () => {
    it('sets selected duration', () => {
      const duration = { numerator: 1, denominator: 8 };

      getState().setSelectedDuration(duration);

      expect(getState().selectedDuration).toEqual(duration);
    });
  });

  describe('Rest Mode', () => {
    it('starts with rest mode disabled', () => {
      expect(getState().isRestMode).toBe(false);
    });

    it('sets rest mode', () => {
      getState().setIsRestMode(true);

      expect(getState().isRestMode).toBe(true);
    });

    it('toggles rest mode', () => {
      expect(getState().isRestMode).toBe(false);

      getState().toggleRestMode();
      expect(getState().isRestMode).toBe(true);

      getState().toggleRestMode();
      expect(getState().isRestMode).toBe(false);
    });
  });

  describe('Dotted Mode', () => {
    it('starts with dotted mode disabled', () => {
      expect(getState().isDotted).toBe(false);
    });

    it('sets dotted mode', () => {
      getState().setIsDotted(true);

      expect(getState().isDotted).toBe(true);
    });

    it('toggles dotted mode', () => {
      expect(getState().isDotted).toBe(false);

      getState().toggleDotted();
      expect(getState().isDotted).toBe(true);

      getState().toggleDotted();
      expect(getState().isDotted).toBe(false);
    });
  });

  describe('Chord Type', () => {
    it('starts with no chord type', () => {
      expect(getState().chordType).toBe('none');
    });

    it('sets chord type', () => {
      getState().setChordType('major');

      expect(getState().chordType).toBe('major');
    });
  });

  describe('Element Selection', () => {
    it('starts with no element selected', () => {
      expect(getState().selectedElementId).toBeNull();
    });

    it('selects element', () => {
      getState().setSelectedElementId('element-123');

      expect(getState().selectedElementId).toBe('element-123');
    });

    it('clears selection', () => {
      getState().setSelectedElementId('element-123');
      getState().setSelectedElementId(null);

      expect(getState().selectedElementId).toBeNull();
    });
  });

  describe('Track Selection', () => {
    it('starts with no track selected', () => {
      expect(getState().selectedTrackId).toBeNull();
    });

    it('selects track', () => {
      getState().setSelectedTrack('track-abc');

      expect(getState().selectedTrackId).toBe('track-abc');
    });

    it('resets stave index when switching to different track', () => {
      // Set initial track with a non-zero stave index
      getState().setSelectedTrack('track-1');
      getState().setSelectedStave(1);

      expect(getState().selectedStaveIndex).toBe(1);

      // Switch to different track
      getState().setSelectedTrack('track-2');

      // Stave index should reset to 0
      expect(getState().selectedStaveIndex).toBe(0);
    });

    it('preserves stave index when selecting same track', () => {
      // Set initial track with a non-zero stave index
      getState().setSelectedTrack('track-1');
      getState().setSelectedStave(1);

      expect(getState().selectedStaveIndex).toBe(1);

      // Select same track again
      getState().setSelectedTrack('track-1');

      // Stave index should be preserved
      expect(getState().selectedStaveIndex).toBe(1);
    });

    it('clears track selection', () => {
      getState().setSelectedTrack('track-abc');
      getState().setSelectedTrack(null);

      expect(getState().selectedTrackId).toBeNull();
    });
  });

  describe('Stave Selection', () => {
    it('starts with stave index 0', () => {
      expect(getState().selectedStaveIndex).toBe(0);
    });

    it('sets stave index', () => {
      getState().setSelectedStave(1);

      expect(getState().selectedStaveIndex).toBe(1);
    });
  });

  describe('Voice Selection', () => {
    it('starts with voice index 0', () => {
      expect(getState().selectedVoiceIndex).toBe(0);
    });

    it('sets voice index', () => {
      getState().setSelectedVoice(1);

      expect(getState().selectedVoiceIndex).toBe(1);
    });
  });

  describe('Editing Context', () => {
    it('sets full editing context', () => {
      getState().setEditingContext('track-xyz', 1, 2);

      expect(getState().selectedTrackId).toBe('track-xyz');
      expect(getState().selectedStaveIndex).toBe(1);
      expect(getState().selectedVoiceIndex).toBe(2);
    });
  });

  describe('Reset', () => {
    it('resets all state to defaults', () => {
      // Modify all state
      getState().setSelectedDuration({ numerator: 1, denominator: 8 });
      getState().setIsRestMode(true);
      getState().setIsDotted(true);
      getState().setChordType('major');
      getState().setSelectedElementId('element-123');
      getState().setSelectedTrack('track-abc');
      getState().setSelectedStave(1);
      getState().setSelectedVoice(1);

      // Reset
      getState().reset();

      // Verify defaults
      expect(getState().selectedDuration).toEqual({ numerator: 1, denominator: 4 });
      expect(getState().isRestMode).toBe(false);
      expect(getState().isDotted).toBe(false);
      expect(getState().chordType).toBe('none');
      expect(getState().selectedElementId).toBeNull();
      expect(getState().selectedTrackId).toBeNull();
      expect(getState().selectedStaveIndex).toBe(0);
      expect(getState().selectedVoiceIndex).toBe(0);
    });
  });
});
