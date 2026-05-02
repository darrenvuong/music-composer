import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { ScoreView } from './ScoreView';
import { EditingPanel } from './EditingPanel';
import { DebugPanel } from 'ui/web';
import { ExportDropdown } from './ExportDropdown';
import { CreativeInputPanel } from './creative/CreativeInputPanel';
import { TrackPanel } from './TrackPanel';
import { DrumSequencer, PianoRoll, ArrangementView } from './editors';
import { useContainerWidth } from '../hooks/useContainerWidth';
import { useClipboard } from '../hooks/useClipboard';
import { useOperationLock } from '../hooks/useOperationLock';
import { usePlaybackState, usePlaybackCountPolling } from '../hooks/usePlaybackState';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useKeyboardNoteEntry } from '../hooks/useKeyboardNoteEntry';
import { useSelectedElement } from '../hooks/useSelectedElement';
import { useDemoLoader } from '../hooks/useDemoLoader';
import {
  useCompositionStore,
  useEditorStore,
  useCompositionActions,
  createComposition,
  createMeasure,
  undo,
  redo,
  useCanUndo,
  useCanRedo,
  TIME_SIGNATURE_OPTIONS,
  KEY_SIGNATURE_OPTIONS,
  FIFTHS_TO_KEY_LABEL,
  applyDot,
  shiftPitchByStep,
  getInstrument,
  parsePitchRange,
  pitchToMidi,
  pitchToString,
  getElementBeatPosition,
  createEmptyPattern,
  drumPatternToScheduledNotes,
  getDrumKit,
  clearPersistedStorage,
} from 'music-engine';
import { useUIStore } from '../store/uiStore';
import type { DrumPattern } from 'types';
import { useAudio } from '../hooks/useAudio';
import { getPlaybackPosition } from 'audio-bridge';
import { DEMO_SONG_REGISTRY, COMPOSITION_DEMO_REGISTRY, isDemoWithDrumPatterns } from '../utils/demos';
import { transcribeMidi, toComposition } from 'midi-transcriber';
import type { Duration, Pitch, Measure, MeasureElement, NoteElement, ArticulationType, Dynamic, HairpinDirection, HairpinEvent } from 'types';
import './NotationEditor.css';

export function NotationEditor() {
  // Initialization
  const [isInitialized, setIsInitialized] = useState(false);
  const setComposition = useCompositionStore((state) => state.setComposition);
  const updateTimeSignature = useCompositionStore((state) => state.updateTimeSignature);
  const updateKeySignature = useCompositionStore((state) => state.updateKeySignature);
  const updateTempo = useCompositionStore((state) => state.updateTempo);
  const addHairpinEvent = useCompositionStore((state) => state.addHairpinEvent);

  // Editor state (from shared store)
  const selectedDuration = useEditorStore((state) => state.selectedDuration);
  const setSelectedDuration = useEditorStore((state) => state.setSelectedDuration);
  const isRestMode = useEditorStore((state) => state.isRestMode);
  const setIsRestMode = useEditorStore((state) => state.setIsRestMode);
  const isDotted = useEditorStore((state) => state.isDotted);
  const setIsDotted = useEditorStore((state) => state.setIsDotted);
  const chordType = useEditorStore((state) => state.chordType);
  const setChordType = useEditorStore((state) => state.setChordType);
  const selectedElementId = useEditorStore((state) => state.selectedElementId);
  const setSelectedElementId = useEditorStore((state) => state.setSelectedElementId);

  // Track selection state (from shared store)
  const selectedTrackId = useEditorStore((state) => state.selectedTrackId);
  const selectedStaveIndex = useEditorStore((state) => state.selectedStaveIndex);
  const setSelectedTrack = useEditorStore((state) => state.setSelectedTrack);
  const setSelectedStave = useEditorStore((state) => state.setSelectedStave);

  // UI visibility state (from shared store)
  const showTimeSigPicker = useUIStore((state) => state.showTimeSigPicker);
  const setShowTimeSigPicker = useUIStore((state) => state.setShowTimeSigPicker);
  const showKeySigPicker = useUIStore((state) => state.showKeySigPicker);
  const setShowKeySigPicker = useUIStore((state) => state.setShowKeySigPicker);
  const showDebugPanel = useUIStore((state) => state.showDebugPanel);
  const setShowDebugPanel = useUIStore((state) => state.setShowDebugPanel);
  const showCreativePanel = useUIStore((state) => state.showCreativePanel);
  const setShowCreativePanel = useUIStore((state) => state.setShowCreativePanel);
  const showEditingPanel = useUIStore((state) => state.showEditingPanel);
  const setShowEditingPanel = useUIStore((state) => state.setShowEditingPanel);

  // Track panel state (local - UI related)
  const [showTrackPanel, setShowTrackPanel] = useState(false);

  // Arrangement view state
  const [showArrangement, setShowArrangement] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<string | undefined>(undefined);

  // Drum patterns state (keyed by track ID)
  const [drumPatterns, setDrumPatterns] = useState<Record<string, DrumPattern>>({});

  // Playback state (metronome, instrument, played count) - from shared hook
  const {
    metronomeEnabled,
    toggleMetronome,
    selectedInstrument,
    isInstrumentLoading,
    changeInstrument,
    notesPlayedCount,
    resetPlayedCount,
    updatePlayedCount,
  } = usePlaybackState();

  // Debug note counts (local - rendered count is UI-specific, not playback-related)
  const [notesRenderedCount, setNotesRenderedCount] = useState(0);

  // Container width for responsive layout
  const { containerRef: scoreContainerRef, width: containerWidth } = useContainerWidth();

  // Hairpin selection state
  const [pendingHairpin, setPendingHairpin] = useState<{ direction: HairpinDirection; startBeat: number } | null>(null);

  // MIDI import ref
  const midiInputRef = useRef<HTMLInputElement>(null);

  // SVG ref for PDF export
  const svgRef = useRef<SVGElement | null>(null);

  // Lock to prevent re-entry during async playback operations (defense-in-depth)
  const { withLock: withPlaybackLock } = useOperationLock();

  // Hooks
  const { isPlaying, isPaused, attackingElementIds, sustainingElementIds, playNote, playComposition, pausePlayback, resumePlayback, stopPlayback } = useAudio();
  const { composition, appendElement, getScheduledNotes, getPedalEvents, getVolumeEvents, updateElementById, deleteElementById } = useCompositionActions();
  const { copyElements, copyDrumPattern, paste } = useClipboard();

  // Demo song loading
  const { loadDemoSong } = useDemoLoader(setComposition, setSelectedTrack);

  // Undo/redo state
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();



  // Get selected track from composition
  const selectedTrack = useMemo(
    () => composition?.tracks.find((t) => t.id === selectedTrackId),
    [composition, selectedTrackId]
  );

  // Get viewMode from the selected track (viewMode is part of the Track model)
  const viewMode = selectedTrack?.viewMode ?? 'notation';

  // Get measures for selected track (for piano roll)
  const selectedTrackMeasures = useMemo(() => {
    if (!selectedTrack) return [];
    // Use staves (new structure) or parts (legacy)
    const stave = selectedTrack.staves?.[0];
    if (stave) {
      return stave.voices[0]?.measures ?? [];
    }
    return selectedTrack.parts[0]?.voices[0]?.measures ?? [];
  }, [selectedTrack]);

  // Create a filtered composition showing only the selected track for ScoreView
  const selectedTrackComposition = useMemo(() => {
    if (!composition || !selectedTrack) return composition;
    return { ...composition, tracks: [selectedTrack] };
  }, [composition, selectedTrack]);

  // Calculate total beats for piano roll
  const totalBeats = useMemo(() => {
    const beatsPerMeasure = composition?.timeSignature?.numerator ?? 4;
    return Math.max(selectedTrackMeasures.length * beatsPerMeasure, 16); // At least 16 beats
  }, [selectedTrackMeasures, composition?.timeSignature]);

  // Handler for piano roll measure changes
  const handlePianoRollMeasuresChange = useCallback(
    (newMeasures: Measure[]) => {
      if (!selectedTrack || !composition) return;

      // Update the composition through the store
      // This is a simplified implementation - just replace measures for first stave/part
      const setComposition = useCompositionStore.getState().setComposition;
      const updatedTracks = composition.tracks.map((track) => {
        if (track.id !== selectedTrack.id) return track;

        if (track.staves && track.staves.length > 0) {
          return {
            ...track,
            staves: track.staves.map((stave, idx) =>
              idx === 0
                ? {
                    ...stave,
                    voices: stave.voices.map((voice, vIdx) =>
                      vIdx === 0 ? { ...voice, measures: newMeasures } : voice
                    ),
                  }
                : stave
            ),
          };
        }

        return {
          ...track,
          parts: track.parts.map((part, idx) =>
            idx === 0
              ? {
                  ...part,
                  voices: part.voices.map((voice, vIdx) =>
                    vIdx === 0 ? { ...voice, measures: newMeasures } : voice
                  ),
                }
              : part
          ),
        };
      });

      setComposition({
        ...composition,
        tracks: updatedTracks,
        updatedAt: new Date().toISOString(),
      });
    },
    [selectedTrack, composition]
  );

  // Get or create drum pattern for selected track
  const getOrCreateDrumPattern = useCallback(
    (trackId: string): DrumPattern => {
      if (drumPatterns[trackId]) {
        return drumPatterns[trackId];
      }
      // Create a new empty pattern
      const newPattern = createEmptyPattern('acoustic', 16, 1);
      setDrumPatterns((prev) => ({ ...prev, [trackId]: newPattern }));
      return newPattern;
    },
    [drumPatterns]
  );

  // Handler for drum pattern changes
  const handleDrumPatternChange = useCallback(
    (pattern: DrumPattern) => {
      if (!selectedTrackId) return;
      setDrumPatterns((prev) => ({ ...prev, [selectedTrackId]: pattern }));
    },
    [selectedTrackId]
  );

  // Calculate total individual notes from composition (excluding rests)
  // Chords count as multiple notes (one per pitch)
  const totalNotesInModel = useCallback((): number => {
    if (!composition) return 0;
    let count = 0;

    const countElement = (el: NoteElement) => {
      if (el.type === 'rest') return;
      if (el.type === 'chord') {
        // Count each note in the chord
        const chord = el as { type: 'chord'; notes: { pitch: Pitch }[] };
        count += chord.notes.length;
      } else if (el.type === 'note') {
        // Skip tieEnd notes - they don't produce new attacks during playback
        // (they extend the previous note's duration instead)
        const note = el as { type: 'note'; tieEnd?: boolean };
        if (!note.tieEnd) {
          count += 1;
        }
      }
    };

    const countMeasures = (measures: { elements: MeasureElement[] }[]) => {
      for (const measure of measures) {
        for (const element of measure.elements) {
          if (element.type === 'tuplet') {
            // Count notes inside tuplet
            const tuplet = element as { type: 'tuplet'; elements: NoteElement[] };
            for (const te of tuplet.elements) {
              countElement(te);
            }
          } else {
            countElement(element as NoteElement);
          }
        }
      }
    };

    // Count across ALL tracks and ALL staves
    for (const track of composition.tracks) {
      // Check staves first (new structure)
      if (track.staves && track.staves.length > 0) {
        for (const stave of track.staves) {
          const measures = stave.voices?.[0]?.measures ?? [];
          countMeasures(measures);
        }
      } else if (track.parts && track.parts.length > 0) {
        // Fall back to legacy parts structure
        for (const part of track.parts) {
          const measures = part.voices?.[0]?.measures ?? [];
          countMeasures(measures);
        }
      }
    }

    return count;
  }, [composition]);

  // Reset played count when composition changes (new song loaded)
  useEffect(() => {
    resetPlayedCount();
  }, [composition?.title, resetPlayedCount]);

  // Poll notes played count during playback (replaces 2 manual useEffect hooks)
  usePlaybackCountPolling(isPlaying, isPaused, updatePlayedCount);

  // Initialize composition on mount - clear any stale persisted data first
  useEffect(() => {
    const initFresh = async () => {
      // Clear any persisted data to ensure clean state
      await clearPersistedStorage();
      // Reset track selection to avoid stale references
      setSelectedTrack(null);

      const newComposition = createComposition('New Composition', {
        timeSignature: { numerator: 4, denominator: 4 },
        keySignature: { fifths: 0, mode: 'major' },
      });
      // Initialize with staves structure (new multi-track format)
      // Piano has 2 staves (treble + bass), initialize ALL staves with empty measure
      if (newComposition.tracks[0].staves && newComposition.tracks[0].staves.length > 0) {
        newComposition.tracks[0].staves.forEach((stave) => {
          stave.voices[0].measures = [createMeasure(1)];
        });
      } else {
        // Fallback to legacy parts structure
        newComposition.tracks[0].parts[0].voices[0].measures = [createMeasure(1)];
      }
      setComposition(newComposition);
      setIsInitialized(true);
    };

    initFresh();
  }, [setComposition, setSelectedTrack]);

  // Auto-select first track on composition load if none selected
  useEffect(() => {
    if (composition && !selectedTrackId) {
      const firstTrackId = composition.tracks[0]?.id;
      if (firstTrackId) {
        setSelectedTrack(firstTrackId);
      }
    }
  }, [composition, selectedTrackId, setSelectedTrack]);

  // Sync selectedTrackId when composition changes (e.g., after refresh/HMR)
  // This ensures we always point to a valid track
  useEffect(() => {
    if (!composition || !selectedTrackId) return;

    const trackExists = composition.tracks.some(t => t.id === selectedTrackId);
    if (!trackExists && composition.tracks.length > 0) {
      // Track ID is stale - this is a bug indicator, log it clearly
      console.warn('[NotationEditor] selectedTrackId points to non-existent track. Resetting to first track.', {
        staleId: selectedTrackId,
        availableIds: composition.tracks.map(t => t.id),
      });
      setSelectedTrack(composition.tracks[0].id);
    }
  }, [composition, selectedTrackId, setSelectedTrack]);

  // Handle pitch shift for selected element
  const handlePitchShift = useCallback((direction: 1 | -1) => {
    if (!selectedElementId || !composition) return;

    const track = composition.tracks.find(t => t.id === selectedTrackId);
    const instrument = track?.instrumentId ? getInstrument(track.instrumentId) : undefined;
    const range = instrument?.writtenRange ? parsePitchRange(instrument.writtenRange) : null;
    if (!range) return;

    let newPitchToPlay: Pitch | null = null;

    updateElementById(selectedElementId, (element) => {
      if (element.type === 'note' && 'pitch' in element) {
        const note = element as { type: 'note'; pitch: Pitch };
        const newPitch = shiftPitchByStep(note.pitch, direction, range);
        newPitchToPlay = newPitch;
        return { ...element, pitch: newPitch };
      }
      if (element.type === 'chord' && 'notes' in element) {
        const chord = element as { type: 'chord'; notes: { pitch: Pitch }[] };
        const newNotes = chord.notes.map(n => ({
          ...n,
          pitch: shiftPitchByStep(n.pitch, direction, range),
        }));
        if (newNotes.length > 0) {
          newPitchToPlay = newNotes[0].pitch;
        }
        return { ...element, notes: newNotes };
      }
      return element;
    });

    // Play audio feedback after the update (not inside the callback)
    if (newPitchToPlay) {
      playNote(newPitchToPlay, selectedDuration, { tempo: composition.tempo ?? 120, instrumentId: track?.instrumentId });
    }
  }, [selectedElementId, composition, updateElementById, playNote, selectedDuration, selectedTrackId]);

  // Selected element queries (consolidated traversal)
  const { findSelectedElement, getArticulations: getSelectedElementArticulations, getDynamic: getSelectedElementDynamic } = useSelectedElement(selectedElementId, composition);

  // Handle copy (Ctrl+C)
  const handleCopy = useCallback(async () => {
    // If in drum grid view, copy the current drum pattern
    if (viewMode === 'drum-grid' && selectedTrackId) {
      const pattern = drumPatterns[selectedTrackId];
      if (pattern) {
        await copyDrumPattern(pattern);
      }
      return;
    }

    // For notation/piano-roll views, copy selected element
    const element = findSelectedElement();
    if (element) {
      await copyElements([element]);
    }
  }, [viewMode, selectedTrackId, drumPatterns, copyDrumPattern, findSelectedElement, copyElements]);

  // Handle paste (Ctrl+V)
  const handlePaste = useCallback(async () => {
    const result = await paste();
    if (!result) return;

    switch (result.type) {
      case 'elements': {
        // Paste elements to current track
        // For now, append each element using the existing flow
        for (const element of result.elements) {
          if (element.type === 'note') {
            appendElement(element.pitch, element.duration, { isRest: false, chordType: 'none' });
          } else if (element.type === 'rest') {
            appendElement({ step: 'B', octave: 4 }, element.duration, { isRest: true, chordType: 'none' });
          } else if (element.type === 'chord') {
            // Append first note of chord (simplified - full chord paste would need more work)
            if (element.notes.length > 0) {
              appendElement(element.notes[0].pitch, element.duration, { isRest: false, chordType: 'none' });
            }
          }
        }
        break;
      }
      case 'drum-pattern': {
        // Paste drum pattern to current track (only in drum-grid view)
        if (viewMode === 'drum-grid' && selectedTrackId) {
          setDrumPatterns((prev) => ({ ...prev, [selectedTrackId]: result.pattern }));
        }
        break;
      }
      case 'measures': {
        // Measure paste not implemented in this phase - would require more complex insertion
        console.log('Measure paste not yet implemented');
        break;
      }
    }
  }, [paste, viewMode, selectedTrackId, appendElement]);

  // Handle delete selected note
  const handleDeleteSelected = useCallback(() => {
    if (!selectedElementId) return;
    deleteElementById(selectedElementId);
    setSelectedElementId(null);
  }, [selectedElementId, deleteElementById, setSelectedElementId]);

  // Play the currently selected note/chord (with cooldown to prevent overlap)
  const [isPlayingSelected, setIsPlayingSelected] = useState(false);
  const handlePlaySelected = useCallback(() => {
    if (!selectedElementId || !composition || isPlayingSelected) return;
    const element = findSelectedElement();
    if (!element) return;

    const track = composition.tracks.find(t => t.id === selectedTrackId);
    const instrumentId = track?.instrumentId;
    const tempo = composition.tempo ?? 120;
    const quarterNoteSecs = 60 / tempo;

    if (element.type === 'note' && 'pitch' in element) {
      const note = element as { pitch: import('types').Pitch; duration: import('types').Duration };
      const midi = pitchToMidi(note.pitch);
      const name = pitchToString(note.pitch);
      console.log(`[PlaySelected] ${name} (MIDI ${midi}), instrument: ${instrumentId}, duration: ${note.duration.numerator}/${note.duration.denominator}`);
      playNote(note.pitch, note.duration, { tempo, instrumentId });
      const durationSecs = (note.duration.numerator / note.duration.denominator) * quarterNoteSecs * 4;
      setIsPlayingSelected(true);
      setTimeout(() => setIsPlayingSelected(false), Math.max(durationSecs * 1000, 300));
    } else if (element.type === 'chord' && 'notes' in element) {
      const chord = element as { notes: { pitch: import('types').Pitch }[]; duration: import('types').Duration };
      const names = chord.notes.map(n => `${pitchToString(n.pitch)} (MIDI ${pitchToMidi(n.pitch)})`).join(', ');
      console.log(`[PlaySelected] chord: [${names}], instrument: ${instrumentId}`);
      for (const n of chord.notes) {
        playNote(n.pitch, chord.duration, { tempo, instrumentId });
      }
      const durationSecs = (chord.duration.numerator / chord.duration.denominator) * quarterNoteSecs * 4;
      setIsPlayingSelected(true);
      setTimeout(() => setIsPlayingSelected(false), Math.max(durationSecs * 1000, 300));
    }
  }, [selectedElementId, composition, findSelectedElement, selectedTrackId, playNote, isPlayingSelected]);

  // Keyboard shortcuts for undo/redo, copy/paste, pitch editing, delete
  useKeyboardShortcuts({
    selectedElementId,
    onPitchShift: handlePitchShift,
    onCopy: handleCopy,
    onPaste: handlePaste,
    onDelete: handleDeleteSelected,
  });

  // Keyboard-driven note entry (A-G for notes, 1-5 for duration, etc.)
  // Completely separate code path from mouse-click input
  const handleKeyboardNoteEntry = useCallback((pitch: Pitch, duration: Duration, options?: { chordType?: import('music-engine').ChordType }) => {
    appendElement(pitch, duration, { isRest: false, chordType: options?.chordType ?? 'none' });
    setSelectedElementId(null);
  }, [appendElement, setSelectedElementId]);

  const handleKeyboardRestEntry = useCallback((duration: Duration) => {
    appendElement({ step: 'B', octave: 4, alter: 0 }, duration, { isRest: true, chordType: 'none' });
    setSelectedElementId(null);
  }, [appendElement, setSelectedElementId]);

  const handleKeyboardPlayNote = useCallback((pitch: Pitch, duration: Duration) => {
    const currentTrackId = useEditorStore.getState().selectedTrackId;
    const track = composition?.tracks.find(t => t.id === currentTrackId);
    playNote(pitch, duration, { tempo: composition?.tempo ?? 120, instrumentId: track?.instrumentId });
  }, [composition, playNote]);

  const handleKeyboardOctaveShift = useCallback((direction: 1 | -1) => {
    // Shift selected note by octave (12 semitones = 7 diatonic steps)
    if (!selectedElementId || !composition) return;

    const track = composition.tracks.find(t => t.id === selectedTrackId);
    const instrument = track?.instrumentId ? getInstrument(track.instrumentId) : undefined;
    const range = instrument?.writtenRange ? parsePitchRange(instrument.writtenRange) : null;
    if (!range) return;

    updateElementById(selectedElementId, (element) => {
      if (element.type === 'note' && 'pitch' in element) {
        const note = element as { type: 'note'; pitch: Pitch };
        const newPitch: Pitch = { ...note.pitch, octave: note.pitch.octave + direction };
        const midi = pitchToMidi(newPitch);
        if (midi >= range.low && midi <= range.high) {
          return { ...element, pitch: newPitch };
        }
      }
      if (element.type === 'chord' && 'notes' in element) {
        const chord = element as { type: 'chord'; notes: { pitch: Pitch }[] };
        const newNotes = chord.notes.map(n => {
          const newPitch: Pitch = { ...n.pitch, octave: n.pitch.octave + direction };
          const midi = pitchToMidi(newPitch);
          if (midi >= range.low && midi <= range.high) {
            return { ...n, pitch: newPitch };
          }
          return n;
        });
        return { ...element, notes: newNotes };
      }
      return element;
    });
  }, [selectedElementId, composition, selectedTrackId, updateElementById]);

  useKeyboardNoteEntry({
    onNoteEntry: handleKeyboardNoteEntry,
    onRestEntry: handleKeyboardRestEntry,
    onPlayNote: handleKeyboardPlayNote,
    onOctaveShift: handleKeyboardOctaveShift,
  });

  // Get effective duration (with dot applied if needed)
  const getEffectiveDuration = useCallback((): Duration => {
    return isDotted ? applyDot(selectedDuration) : selectedDuration;
  }, [selectedDuration, isDotted]);

  // Handle staff click - add note/rest/chord
  const handleStaffClick = useCallback((pitch: Pitch, measureIndex?: number) => {
    const duration = getEffectiveDuration();

    // Play sound (unless rest)
    if (!isRestMode) {
      // Read selectedTrackId directly from the store to avoid stale closure.
      // ScoreView calls onTrackSelect (updating the store) before onStaffClick
      // in the same click handler, so the React state hasn't re-rendered yet.
      const currentTrackId = useEditorStore.getState().selectedTrackId;
      const selectedTrack = composition?.tracks.find(t => t.id === currentTrackId);
      const instrumentId = selectedTrack?.instrumentId;
      playNote(pitch, duration, { tempo: composition?.tempo ?? 120, instrumentId });
    }

    // Add to composition (measureIndex passed for auto rest-fill)
    appendElement(pitch, duration, { isRest: isRestMode, chordType, targetMeasureIndex: measureIndex });

    // Clear selection when adding new notes
    setSelectedElementId(null);
  }, [getEffectiveDuration, isRestMode, chordType, playNote, appendElement, composition]);

  // Handle piano keyboard input - similar to staff click but piano plays its own sound
  const handlePianoInput = useCallback((pitch: Pitch) => {
    const duration = getEffectiveDuration();

    // Add to composition (piano already plays sound on key press)
    appendElement(pitch, duration, { isRest: false, chordType });

    // Clear selection when adding new notes
    setSelectedElementId(null);
  }, [getEffectiveDuration, chordType, appendElement]);

  // Handle note click - select existing note
  const handleNoteClick = useCallback((elementId: string) => {
    // Toggle selection if same note, otherwise select new note
    const isDeselecting = selectedElementId === elementId;
    setSelectedElementId(isDeselecting ? null : elementId);

    // Auto-show editing panel when selecting a note
    if (!isDeselecting) {
      setShowEditingPanel(true);
    }
  }, [selectedElementId, setSelectedElementId, setShowEditingPanel]);

  // Handle track selection from ScoreView click
  const handleTrackSelect = useCallback((trackId: string, staveIndex: number) => {
    setSelectedTrack(trackId);
    setSelectedStave(staveIndex);
  }, [setSelectedTrack, setSelectedStave]);

  // Handle rhythm tapper input - log durations to console for now
  // Future: could use durations to set selected duration or add rhythmic pattern
  const handleRhythmInput = useCallback((durations: Duration[]) => {
    console.log('Rhythm tapper output:', durations);
    // For now, set the selected duration to the last tapped duration
    if (durations.length > 0) {
      const lastDuration = durations[durations.length - 1];
      setSelectedDuration(lastDuration);
      setIsDotted(false); // Reset dotted mode when rhythm sets duration
    }
  }, []);

  // Handle humming notes accepted (after review in CreativeInputPanel)
  const handleHummingAccept = useCallback((notes: NoteElement[]) => {
    // Add each note to the composition in sequence
    for (const note of notes) {
      if (note.type === 'note') {
        appendElement(note.pitch, note.duration, { isRest: false, chordType: 'none' });
      }
    }
    setSelectedElementId(null);
  }, [appendElement]);

  // Handle render complete callback from ScoreView
  const handleRenderComplete = useCallback((count: number) => {
    setNotesRenderedCount(count);
  }, []);

  // Toggle articulation on selected element
  const handleToggleArticulation = useCallback((articulation: ArticulationType) => {
    if (!selectedElementId) return;

    updateElementById(selectedElementId, (element) => {
      const currentArticulations = ('articulations' in element ? element.articulations : []) ?? [];
      const hasArticulation = currentArticulations.includes(articulation);

      if (hasArticulation) {
        // Remove articulation
        return {
          ...element,
          articulations: currentArticulations.filter(a => a !== articulation),
        };
      } else {
        // Add articulation
        return {
          ...element,
          articulations: [...currentArticulations, articulation],
        };
      }
    });
  }, [selectedElementId, updateElementById]);

  // Set dynamic on selected element
  const handleSelectDynamic = useCallback((dynamic: Dynamic | null) => {
    if (!selectedElementId) return;

    updateElementById(selectedElementId, (element) => {
      if (dynamic === null) {
        // Remove dynamic
        const { dynamic: _, ...rest } = element as { dynamic?: Dynamic };
        return rest as typeof element;
      } else {
        // Set dynamic
        return {
          ...element,
          dynamic,
        };
      }
    });
  }, [selectedElementId, updateElementById]);

  // Get beat position of selected element (delegates to music-engine utility)
  const getSelectedElementBeat = useCallback((): number | null => {
    if (!selectedElementId || !composition) return null;
    return getElementBeatPosition(composition, selectedElementId);
  }, [selectedElementId, composition]);

  // Handle starting a hairpin
  const handleStartHairpin = useCallback((direction: HairpinDirection) => {
    const beat = getSelectedElementBeat();
    if (beat === null) return;
    setPendingHairpin({ direction, startBeat: beat });
  }, [getSelectedElementBeat]);

  // Handle canceling a hairpin
  const handleCancelHairpin = useCallback(() => {
    setPendingHairpin(null);
  }, []);

  // Handle completing a hairpin
  const handleCompleteHairpin = useCallback((targetDynamic?: Dynamic) => {
    if (!pendingHairpin) return;
    const endBeat = getSelectedElementBeat();
    if (endBeat === null || endBeat <= pendingHairpin.startBeat) return;

    const hairpin: HairpinEvent = {
      type: 'hairpin',
      direction: pendingHairpin.direction,
      startBeat: pendingHairpin.startBeat,
      endBeat,
      targetDynamic,
    };

    addHairpinEvent(hairpin);
    setPendingHairpin(null);
    setSelectedElementId(null);
  }, [pendingHairpin, getSelectedElementBeat, addHairpinEvent]);

  // Handle play/pause toggle
  const handlePlayPause = useCallback(async () => {
    await withPlaybackLock(async () => {
      if (isPlaying) {
        pausePlayback();
      } else if (isPaused) {
        await resumePlayback();
      } else {
        const notes = getScheduledNotes();
        const tempo = composition?.tempo ?? 120;

        // Find the latest start time among notation notes to determine composition duration
        const maxEndTime = notes.reduce((max, n) => Math.max(max, n.startTime), 0);

        // Convert drum patterns to scheduled notes and merge
        for (const [trackId, pattern] of Object.entries(drumPatterns)) {
          const kit = getDrumKit(pattern.kitId);
          if (!kit) continue;
          // Check if this track is muted
          const track = composition?.tracks.find(t => t.id === trackId);
          if (track?.muted) continue;

          // Respect pattern loop settings
          const patternDuration = pattern.bars * (240 / tempo);
          let repeatCount: number;
          if (pattern.loop === false) {
            repeatCount = 1;
          } else if (maxEndTime > 0) {
            // Auto-calculate from composition duration, but respect loopCount as minimum
            const autoCount = Math.ceil(maxEndTime / patternDuration);
            repeatCount = Math.max(autoCount, 1);
          } else {
            repeatCount = pattern.loopCount ?? 8;
          }

          const drumNotes = drumPatternToScheduledNotes(pattern, kit, 0, tempo, repeatCount);
          // Stamp trackId so audio system routes through drum-kit instrument
          for (const n of drumNotes) {
            n.trackId = trackId;
          }
          notes.push(...drumNotes);
        }

        if (notes.length > 0) {
          const pedalEvents = getPedalEvents();
          const volumeEvents = getVolumeEvents();
          await playComposition(notes, {
            tempo,
            pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
            volumeEvents: volumeEvents.length > 0 ? volumeEvents : undefined,
            metronome: metronomeEnabled,
            timeSignature: composition?.timeSignature,
          });
        }
      }
    });
  }, [isPlaying, isPaused, pausePlayback, resumePlayback, getScheduledNotes, getPedalEvents, getVolumeEvents, playComposition, composition?.tempo, composition?.timeSignature, composition?.tracks, metronomeEnabled, withPlaybackLock, drumPatterns]);

  // Handle stop (return to beginning)
  const handleStop = useCallback(() => {
    stopPlayback();
    resetPlayedCount(); // Reset debug counter
  }, [stopPlayback, resetPlayedCount]);

  // Handle MIDI file import
  const handleMidiImport = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const result = transcribeMidi(buffer);
      const imported = toComposition(result, file.name.replace(/\.mid$/i, '').replace(/\.midi$/i, ''));
      // Reset track selection before setting new composition to avoid stale references
      setSelectedTrack(null);
      setComposition(imported);

      if (result.warnings.length > 0) {
        console.warn('MIDI import warnings:', result.warnings);
      }

      // Log transcription summary
      console.log('MIDI imported:', {
        title: imported.title,
        tempo: imported.tempo,
        timeSignature: `${imported.timeSignature.numerator}/${imported.timeSignature.denominator}`,
        keySignature: imported.keySignature,
        notes: result.parsed.notes.length,
        ties: result.ties.length,
        dynamics: result.dynamics.length,
        tuplets: result.tuplets.length,
        pedalEvents: result.pedalEvents.length,
      });
    } catch (error) {
      console.error('Failed to import MIDI file:', error);
      alert('Failed to import MIDI file. Please check the console for details.');
    }

    // Reset input so same file can be imported again
    event.target.value = '';
  }, [setComposition]);

  if (!isInitialized) {
    return <div className="loading">Initializing...</div>;
  }

  return (
    <div className={`notation-editor ${showEditingPanel ? 'panel-open' : ''} ${showTrackPanel ? 'track-panel-open' : ''}`}>
      {/* Track Panel */}
      <TrackPanel
        isOpen={showTrackPanel}
        onClose={() => setShowTrackPanel(false)}
      />

      {/* Header */}
      <div className="header">
        <div className="signature-buttons">
          {/* Time Signature Picker */}
          <button
            className="sig-btn"
            onClick={() => setShowTimeSigPicker(!showTimeSigPicker)}
          >
            {composition?.timeSignature.numerator}/{composition?.timeSignature.denominator}
          </button>
          {showTimeSigPicker && (
            <div className="picker-dropdown">
              {TIME_SIGNATURE_OPTIONS.map(({ label, value }) => (
                <button
                  key={label}
                  onClick={() => {
                    updateTimeSignature(value);
                    setShowTimeSigPicker(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Key Signature Picker */}
          <button
            className="sig-btn"
            onClick={() => setShowKeySigPicker(!showKeySigPicker)}
          >
            {FIFTHS_TO_KEY_LABEL[composition?.keySignature.fifths ?? 0] ?? 'C'}
          </button>
          {showKeySigPicker && (
            <div className="picker-dropdown">
              {KEY_SIGNATURE_OPTIONS.slice(0, 5).map(({ fifths }) => (
                <button
                  key={fifths}
                  onClick={() => {
                    updateKeySignature({ fifths, mode: 'major' });
                    setShowKeySigPicker(false);
                  }}
                >
                  {FIFTHS_TO_KEY_LABEL[fifths]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Undo/Redo buttons */}
        <button
          className="sig-btn"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          style={{ opacity: canUndo ? 1 : 0.4 }}
        >
          Undo
        </button>
        <button
          className="sig-btn"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          style={{ marginLeft: 4, opacity: canRedo ? 1 : 0.4 }}
        >
          Redo
        </button>



        <button
          className={`play-btn ${isPlaying ? 'active' : ''}`}
          onClick={handlePlayPause}
          style={{ marginLeft: 8 }}
        >
          {isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Play'}
        </button>
        {(isPlaying || isPaused) && (
          <button
            className="sig-btn"
            onClick={handleStop}
            style={{ marginLeft: 4, background: '#c62828', color: '#fff', border: 'none' }}
          >
            Stop
          </button>
        )}

        {/* MIDI Import */}
        <label
          className="sig-btn"
          style={{ marginLeft: 8, background: '#0288d1', color: '#fff', border: 'none', cursor: 'pointer' }}
        >
          Import MIDI
          <input
            ref={midiInputRef}
            type="file"
            accept=".mid,.midi"
            onChange={handleMidiImport}
            style={{ display: 'none' }}
          />
        </label>

        {/* Export Dropdown */}
        {composition && (
          <ExportDropdown
            composition={composition}
            svgRef={svgRef}
            onTriggerPlayback={(onComplete) => {
              // Reuse the same playback setup as handlePlayPause
              if (isPlaying) return; // Don't start if already playing
              const notes = getScheduledNotes();
              const tempo = composition.tempo ?? 120;

              // Merge drum patterns
              const maxEndTime = notes.reduce((max, n) => Math.max(max, n.startTime), 0);
              for (const [trackId, pattern] of Object.entries(drumPatterns)) {
                const kit = getDrumKit(pattern.kitId);
                if (!kit) continue;
                const track = composition.tracks.find(t => t.id === trackId);
                if (track?.muted) continue;
                const patternDuration = pattern.bars * (240 / tempo);
                let repeatCount: number;
                if (pattern.loop === false) {
                  repeatCount = 1;
                } else if (maxEndTime > 0) {
                  repeatCount = Math.max(Math.ceil(maxEndTime / patternDuration), 1);
                } else {
                  repeatCount = pattern.loopCount ?? 8;
                }
                const drumNotes = drumPatternToScheduledNotes(pattern, kit, 0, tempo, repeatCount);
                for (const n of drumNotes) n.trackId = trackId;
                notes.push(...drumNotes);
              }

              if (notes.length > 0) {
                const pedalEvents = getPedalEvents();
                const volumeEvents = getVolumeEvents();
                playComposition(notes, {
                  tempo,
                  pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
                  volumeEvents: volumeEvents.length > 0 ? volumeEvents : undefined,
                  timeSignature: composition.timeSignature,
                  onComplete,
                });
              }
            }}
          />
        )}

        {/* Demo Songs Dropdown */}
        <select
          onChange={(e) => {
            if (e.target.value) {
              loadDemoSong(e.target.value);
              e.target.value = ''; // Reset to placeholder
            }
          }}
          defaultValue=""
          style={{
            marginLeft: 8,
            padding: '6px 10px',
            border: '1px solid #ccc',
            borderRadius: 4,
            fontSize: 13,
            cursor: 'pointer',
            background: '#fff',
          }}
          title="Load a demo song"
        >
          <option value="" disabled>Demo Songs</option>
          {DEMO_SONG_REGISTRY.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.title}</option>
          ))}
        </select>

        {/* Composition Demo Buttons (multi-track, new instruments, etc.) */}
        {COMPOSITION_DEMO_REGISTRY.map((entry) => (
          <button
            key={entry.id}
            onClick={async () => {
              const result = await entry.loader();
              setSelectedTrack(null);
              if (isDemoWithDrumPatterns(result)) {
                setComposition(result.composition);
                setDrumPatterns(result.drumPatterns);
              } else {
                setComposition(result);
              }
              setShowTrackPanel(true);
            }}
            style={{
              marginLeft: 8,
              padding: '6px 12px',
              border: `1px solid ${entry.buttonColor}`,
              borderRadius: 4,
              fontSize: 13,
              cursor: 'pointer',
              background: entry.buttonColor,
              color: '#fff',
              fontWeight: 'bold',
            }}
            title={entry.buttonTitle}
          >
            {entry.title}
          </button>
        ))}

        {/* Creative Input toggle button */}
        <button
          className={`sig-btn ${showCreativePanel ? 'active' : ''}`}
          onClick={() => setShowCreativePanel(!showCreativePanel)}
          style={{
            marginLeft: 8,
            background: showCreativePanel ? '#9c27b0' : '#e0e0e0',
            color: showCreativePanel ? '#fff' : '#333',
            border: 'none',
            fontWeight: showCreativePanel ? 'bold' : 'normal',
          }}
          title="Open creative input panel (piano, humming, rhythm)"
        >
          Create
        </button>

        {/* Edit toggle button */}
        <button
          className={`sig-btn ${showEditingPanel ? 'active' : ''}`}
          onClick={() => setShowEditingPanel(!showEditingPanel)}
          style={{
            marginLeft: 4,
            background: showEditingPanel ? '#ff5722' : '#e0e0e0',
            color: showEditingPanel ? '#fff' : '#333',
            border: 'none',
            fontWeight: showEditingPanel ? 'bold' : 'normal',
          }}
          title="Open editing tools panel"
        >
          Edit
        </button>

        {/* Tracks toggle button */}
        <button
          className={`sig-btn ${showTrackPanel ? 'active' : ''}`}
          onClick={() => setShowTrackPanel(!showTrackPanel)}
          style={{
            marginLeft: 4,
            background: showTrackPanel ? '#673ab7' : '#e0e0e0',
            color: showTrackPanel ? '#fff' : '#333',
            border: 'none',
            fontWeight: showTrackPanel ? 'bold' : 'normal',
          }}
          title="Open track panel"
        >
          Tracks
        </button>

        {/* Arrange toggle button */}
        <button
          className={`sig-btn ${showArrangement ? 'active' : ''}`}
          onClick={() => setShowArrangement(!showArrangement)}
          style={{
            marginLeft: 4,
            background: showArrangement ? '#00897b' : '#e0e0e0',
            color: showArrangement ? '#fff' : '#333',
            border: 'none',
            fontWeight: showArrangement ? 'bold' : 'normal',
          }}
          title="Open arrangement view (song sections)"
        >
          Arrange
        </button>

        <span className="title">{composition?.title ?? 'New Composition'}</span>
      </div>

      {/* Score / Piano Roll / Drum Sequencer - based on selected track's viewMode */}
      <div className="score-container" ref={scoreContainerRef}>
        {viewMode === 'notation' && (
          <ScoreView
            composition={selectedTrackComposition}
            width={containerWidth}
            attackingElementIds={attackingElementIds}
            sustainingElementIds={sustainingElementIds}
            selectedElementId={selectedElementId}
            selectedTrackId={selectedTrackId}
            selectedStaveIndex={selectedStaveIndex}
            onStaffClick={handleStaffClick}
            onNoteClick={handleNoteClick}
            onTrackSelect={handleTrackSelect}
            onRenderComplete={handleRenderComplete}
            svgRef={svgRef}
          />
        )}
        {viewMode === 'piano-roll' && selectedTrack && (
          <PianoRoll
            measures={selectedTrackMeasures}
            onMeasuresChange={handlePianoRollMeasuresChange}
            totalBeats={totalBeats}
            beatsPerMeasure={composition?.timeSignature?.numerator ?? 4}
            selectedNoteId={selectedElementId ?? undefined}
            onNoteSelect={setSelectedElementId}
            isPlaying={isPlaying}
            isPaused={isPaused}
            getPlaybackPosition={getPlaybackPosition}
            tempo={composition?.tempo ?? 120}
            playingNoteIds={sustainingElementIds}
          />
        )}
        {viewMode === 'drum-grid' && selectedTrack && (
          <DrumSequencer
            pattern={getOrCreateDrumPattern(selectedTrack.id)}
            onPatternChange={handleDrumPatternChange}
            tempo={composition?.tempo ?? 120}
            onPlayPattern={(notes) => {
              // Stamp trackId so audio routes through drum-kit instrument
              for (const n of notes) {
                n.trackId = selectedTrack.id;
              }
              playComposition(notes, {
                tempo: composition?.tempo ?? 120,
                timeSignature: composition?.timeSignature,
              });
            }}
          />
        )}
      </div>

      {/* Arrangement View */}
      {showArrangement && (
        <ArrangementView
          selectedSectionId={selectedSectionId}
          onSectionSelect={(id) => setSelectedSectionId(id ?? undefined)}
        />
      )}

      {/* Creative Input Panel */}
      <CreativeInputPanel
        isOpen={showCreativePanel}
        onClose={() => setShowCreativePanel(false)}
        onNoteInput={handlePianoInput}
        onHummingAccept={handleHummingAccept}
        onRhythmComplete={handleRhythmInput}
        selectedDuration={selectedDuration}
        disabled={isPlaying}
        bpm={composition?.tempo ?? 120}
      />

      {/* Editing Panel */}
      <EditingPanel
        isOpen={showEditingPanel}
        onClose={() => setShowEditingPanel(false)}
        selectedDuration={selectedDuration}
        onDurationSelect={setSelectedDuration}
        isRestMode={isRestMode}
        onRestModeToggle={() => setIsRestMode(!isRestMode)}
        isDotted={isDotted}
        onDottedToggle={() => setIsDotted(!isDotted)}
        chordType={chordType}
        onChordTypeSelect={setChordType}
        selectedElementId={selectedElementId}
        currentArticulations={getSelectedElementArticulations()}
        onToggleArticulation={handleToggleArticulation}
        currentDynamic={getSelectedElementDynamic()}
        onSelectDynamic={handleSelectDynamic}
        selectedElementBeat={getSelectedElementBeat()}
        pendingHairpin={pendingHairpin}
        onStartHairpin={handleStartHairpin}
        onCancelHairpin={handleCancelHairpin}
        onCompleteHairpin={handleCompleteHairpin}
        tempo={composition?.tempo ?? 120}
        onTempoChange={updateTempo}
        metronomeEnabled={metronomeEnabled}
        onMetronomeToggle={toggleMetronome}
        selectedInstrument={selectedInstrument}
        onInstrumentChange={changeInstrument}
        isInstrumentLoading={isInstrumentLoading}
        isPlaying={isPlaying}
        onDelete={handleDeleteSelected}
        onPlaySelected={handlePlaySelected}
        isPlayingSelected={isPlayingSelected}
      />

      {/* Debug Panel */}
      <DebugPanel
        isOpen={showDebugPanel}
        onClose={() => setShowDebugPanel(false)}
        onOpen={() => setShowDebugPanel(true)}
        totalNotesInModel={totalNotesInModel()}
        notesRenderedCount={notesRenderedCount}
        notesPlayedCount={notesPlayedCount}
        isPlaying={isPlaying}
        isPaused={isPaused}
      />
    </div>
  );
}
