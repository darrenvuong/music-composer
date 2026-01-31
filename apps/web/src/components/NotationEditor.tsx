import { useState, useCallback, useEffect, useRef } from 'react';
import { ScoreView } from './ScoreView';
import { Toolbar } from './Toolbar';
import { ChordPalette } from './ChordPalette';
import { ArticulationPalette } from './ArticulationPalette';
import { DynamicsPalette } from './DynamicsPalette';
import { HairpinPalette } from './HairpinPalette';
import { ExportDropdown } from './ExportDropdown';
import { PianoKeyboard } from './creative/PianoKeyboard';
import { RhythmTapper } from './creative/RhythmTapper';
import { HummingRecorder } from './creative/HummingRecorder';
import { HummingReview } from './creative/HummingReview';
import type { DetectedPitchEvent } from '../hooks/usePitchDetection';
import { useCompositionStore, createComposition, createMeasure, createNote, createChord, createTuplet, undo, redo, useCanUndo, useCanRedo } from 'music-engine';
import { useAudio } from '../hooks/useAudio';
import { setInstrument, getNotesPlayedCount } from 'audio-bridge';
import type { InstrumentType } from 'audio-bridge';
import { useCompositionActions } from '../hooks/useCompositionActions';
import { applyDot } from '../utils/musicTheory';
import { DEMO_SONGS } from '../utils/demoSongs';
import { transcribeMidi, toComposition } from 'midi-transcriber';
import type { DemoElement, DemoTuplet } from '../utils/demoSongs';
import type { ChordType } from '../utils/musicTheory';
import type { Duration, Pitch, TimeSignature, Measure, PedalEvent, TempoEvent, NoteElement, ArticulationType, Dynamic, HairpinDirection, HairpinEvent } from 'types';
import './NotationEditor.css';

const TIME_SIGNATURES: TimeSignature[] = [
  { numerator: 4, denominator: 4 },
  { numerator: 3, denominator: 4 },
  { numerator: 2, denominator: 4 },
  { numerator: 6, denominator: 8 },
];

const KEY_SIGNATURES = [
  { fifths: 0, name: 'C' },
  { fifths: 1, name: 'G' },
  { fifths: 2, name: 'D' },
  { fifths: -1, name: 'F' },
  { fifths: -2, name: 'Bb' },
];

export function NotationEditor() {
  // Initialization
  const [isInitialized, setIsInitialized] = useState(false);
  const setComposition = useCompositionStore((state) => state.setComposition);
  const updateTimeSignature = useCompositionStore((state) => state.updateTimeSignature);
  const updateKeySignature = useCompositionStore((state) => state.updateKeySignature);
  const updateTempo = useCompositionStore((state) => state.updateTempo);
  const addHairpinEvent = useCompositionStore((state) => state.addHairpinEvent);

  // Editor state
  const [selectedDuration, setSelectedDuration] = useState<Duration>({ numerator: 1, denominator: 4 });
  const [isRestMode, setIsRestMode] = useState(false);
  const [isDotted, setIsDotted] = useState(false);
  const [chordType, setChordType] = useState<ChordType>('none');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Picker visibility
  const [showTimeSigPicker, setShowTimeSigPicker] = useState(false);
  const [showKeySigPicker, setShowKeySigPicker] = useState(false);

  // Metronome state
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);

  // Instrument state
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentType>('piano');
  const [isInstrumentLoading, setIsInstrumentLoading] = useState(false);

  // Debug note counts
  const [notesRenderedCount, setNotesRenderedCount] = useState(0);
  const [notesPlayedCount, setNotesPlayedCount] = useState(0);
  const [showDebugPanel, setShowDebugPanel] = useState(true);

  // Piano keyboard visibility
  const [showPiano, setShowPiano] = useState(false);

  // Rhythm tapper visibility
  const [showRhythmTapper, setShowRhythmTapper] = useState(false);

  // Humming recorder visibility
  const [showHumming, setShowHumming] = useState(false);

  // Humming review state
  const [showHummingReview, setShowHummingReview] = useState(false);
  const [hummingDetectedNotes, setHummingDetectedNotes] = useState<DetectedPitchEvent[] | null>(null);
  const [hummingQualityWarning, setHummingQualityWarning] = useState<string | null>(null);

  // Handle instrument change
  const handleInstrumentChange = useCallback(async (instrument: InstrumentType) => {
    if (instrument === selectedInstrument || isInstrumentLoading) return;

    setIsInstrumentLoading(true);
    try {
      await setInstrument(instrument);
      setSelectedInstrument(instrument);
    } catch (error) {
      console.error('Failed to load instrument:', error);
    } finally {
      setIsInstrumentLoading(false);
    }
  }, [selectedInstrument, isInstrumentLoading]);


  // Hairpin selection state
  const [pendingHairpin, setPendingHairpin] = useState<{ direction: HairpinDirection; startBeat: number } | null>(null);

  // MIDI import ref
  const midiInputRef = useRef<HTMLInputElement>(null);

  // SVG ref for PDF export
  const svgRef = useRef<SVGElement | null>(null);

  // Hooks
  const { isPlaying, isPaused, playingElementId, playNote, playComposition, pausePlayback, resumePlayback, stopPlayback } = useAudio();
  const { composition, appendElement, getScheduledNotes, getPedalEvents, updateElementById } = useCompositionActions();

  // Undo/redo state
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  // Calculate total individual notes from composition (excluding rests)
  // Chords count as multiple notes (one per pitch)
  const totalNotesInModel = useCallback((): number => {
    if (!composition) return 0;
    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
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
    return count;
  }, [composition]);

  // Reset played count when composition changes (new song loaded)
  useEffect(() => {
    setNotesPlayedCount(0);
  }, [composition?.title]);

  // Poll notes played count during playback
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setNotesPlayedCount(getNotesPlayedCount());
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying]);

  // Update played count when playback stops
  useEffect(() => {
    if (!isPlaying && !isPaused) {
      // Playback finished or stopped - get final count
      setNotesPlayedCount(getNotesPlayedCount());
    }
  }, [isPlaying, isPaused]);

  // Initialize composition on mount
  useEffect(() => {
    const newComposition = createComposition('New Composition', {
      timeSignature: { numerator: 4, denominator: 4 },
      keySignature: { fifths: 0, mode: 'major' },
    });
    newComposition.tracks[0].parts[0].voices[0].measures = [createMeasure(1)];
    setComposition(newComposition);
    setIsInitialized(true);
  }, [setComposition]);

  // Keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Get effective duration (with dot applied if needed)
  const getEffectiveDuration = useCallback((): Duration => {
    return isDotted ? applyDot(selectedDuration) : selectedDuration;
  }, [selectedDuration, isDotted]);

  // Handle staff click - add note/rest/chord
  const handleStaffClick = useCallback((pitch: Pitch) => {
    const duration = getEffectiveDuration();

    // Play sound (unless rest)
    if (!isRestMode) {
      playNote(pitch, duration, composition?.tempo ?? 120);
    }

    // Add to composition
    appendElement(pitch, duration, { isRest: isRestMode, chordType });

    // Clear selection when adding new notes
    setSelectedElementId(null);
  }, [getEffectiveDuration, isRestMode, chordType, playNote, appendElement, composition?.tempo]);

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
    setSelectedElementId(prev => prev === elementId ? null : elementId);
  }, []);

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

  // Handle humming recording complete - show review
  const handleHummingComplete = useCallback((events: DetectedPitchEvent[]) => {
    if (events.length === 0) {
      setHummingQualityWarning('No notes detected. Try humming louder or with clearer pitch.');
      return;
    }

    // Check if any events had low clarity (quality warning)
    const avgClarity = events.reduce((sum, e) => sum + e.clarity, 0) / events.length;
    if (avgClarity < 0.85) {
      setHummingQualityWarning('Audio quality was low. Results may be inaccurate.');
    } else {
      setHummingQualityWarning(null);
    }

    setHummingDetectedNotes(events);
    setShowHummingReview(true);
    setShowHumming(false); // Hide recorder while reviewing
  }, []);

  // Handle review accept - add notes to composition
  const handleReviewAccept = useCallback((notes: NoteElement[]) => {
    // Add each note to the composition in sequence
    for (const note of notes) {
      if (note.type === 'note') {
        appendElement(note.pitch, note.duration, { isRest: false, chordType: 'none' });
      }
    }

    // Close review and clear state
    setShowHummingReview(false);
    setHummingDetectedNotes(null);
    setHummingQualityWarning(null);
    setSelectedElementId(null);
  }, [appendElement]);

  // Handle review cancel
  const handleReviewCancel = useCallback(() => {
    setShowHummingReview(false);
    setHummingDetectedNotes(null);
    setHummingQualityWarning(null);
    // Optionally show recorder again
    setShowHumming(true);
  }, []);

  // Handle render complete callback from ScoreView
  const handleRenderComplete = useCallback((count: number) => {
    setNotesRenderedCount(count);
  }, []);

  // Get current articulations of selected element
  const getSelectedElementArticulations = useCallback((): ArticulationType[] => {
    if (!selectedElementId || !composition) return [];

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.id === selectedElementId && 'articulations' in element) {
          return element.articulations ?? [];
        }
        // Check inside tuplets
        if (element.type === 'tuplet') {
          const tuplet = element as { type: 'tuplet'; elements: NoteElement[] };
          for (const te of tuplet.elements) {
            if (te.id === selectedElementId && 'articulations' in te) {
              return te.articulations ?? [];
            }
          }
        }
      }
    }
    return [];
  }, [selectedElementId, composition]);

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

  // Get current dynamic of selected element
  const getSelectedElementDynamic = useCallback((): Dynamic | null => {
    if (!selectedElementId || !composition) return null;

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.id === selectedElementId && 'dynamic' in element) {
          return element.dynamic ?? null;
        }
        // Check inside tuplets
        if (element.type === 'tuplet') {
          const tuplet = element as { type: 'tuplet'; elements: NoteElement[] };
          for (const te of tuplet.elements) {
            if (te.id === selectedElementId && 'dynamic' in te) {
              return te.dynamic ?? null;
            }
          }
        }
      }
    }
    return null;
  }, [selectedElementId, composition]);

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

  // Get beat position of selected element
  const getSelectedElementBeat = useCallback((): number | null => {
    if (!selectedElementId || !composition) return null;

    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    const beatsPerMeasure = composition.timeSignature.numerator;
    let currentBeat = 0;

    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.id === selectedElementId) {
          // Check if element has startBeat (from MIDI)
          if ('startBeat' in element && element.startBeat !== undefined) {
            return element.startBeat;
          }
          return currentBeat;
        }
        // Check inside tuplets
        if (element.type === 'tuplet') {
          const tuplet = element as { type: 'tuplet'; ratio: { actual: number; normal: number }; elements: NoteElement[] };
          let tupletBeatOffset = 0;
          for (const te of tuplet.elements) {
            if (te.id === selectedElementId) {
              if ('startBeat' in te && te.startBeat !== undefined) {
                return te.startBeat;
              }
              return currentBeat + tupletBeatOffset;
            }
            // Calculate beat offset within tuplet
            const writtenDuration = te.duration.numerator / te.duration.denominator * beatsPerMeasure;
            const actualDuration = writtenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
            tupletBeatOffset += actualDuration;
          }
          // Advance by tuplet's total duration
          const tupletTotalWritten = tuplet.elements.reduce(
            (sum, el) => sum + el.duration.numerator / el.duration.denominator * beatsPerMeasure, 0
          );
          currentBeat += tupletTotalWritten * (tuplet.ratio.normal / tuplet.ratio.actual);
        } else {
          // Advance by element duration
          const dur = 'duration' in element ? element.duration : { numerator: 1, denominator: 4 };
          currentBeat += dur.numerator / dur.denominator * beatsPerMeasure;
        }
      }
    }
    return null;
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
  const handlePlayPause = useCallback(() => {
    if (isPlaying) {
      pausePlayback();
    } else if (isPaused) {
      resumePlayback();
    } else {
      const notes = getScheduledNotes();
      if (notes.length > 0) {
        const pedalEvents = getPedalEvents();
        playComposition(notes, {
          tempo: composition?.tempo ?? 120,
          pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
          metronome: metronomeEnabled,
          timeSignature: composition?.timeSignature,
        });
      }
    }
  }, [isPlaying, isPaused, pausePlayback, resumePlayback, getScheduledNotes, getPedalEvents, playComposition, composition?.tempo, composition?.timeSignature, metronomeEnabled]);

  // Handle stop (return to beginning)
  const handleStop = useCallback(() => {
    stopPlayback();
    setNotesPlayedCount(0); // Reset debug counter
  }, [stopPlayback]);

  // Helper to create a note element from DemoElement
  const createNoteElement = (element: DemoElement): NoteElement => {
    if (element.pitches.length === 1) {
      return createNote(element.pitches[0], element.duration, {
        velocity: element.velocity,
        dynamic: element.dynamic,
        articulations: element.articulations,
        startBeat: element.startBeat,
        tieStart: element.tieStart,
        tieEnd: element.tieEnd,
        graceNotes: element.graceNotes,
      });
    } else {
      return createChord(element.pitches.map(p => ({ pitch: p })), element.duration, {
        velocity: element.velocity,
        dynamic: element.dynamic,
        articulations: element.articulations,
        startBeat: element.startBeat,
      });
    }
  };

  // Calculate duration of an element (handling tuplets)
  const getElementDuration = (item: DemoElement | DemoTuplet): number => {
    if ('isTuplet' in item && item.isTuplet) {
      // Tuplet duration = sum of written durations * (normal/actual)
      // e.g., triplet of 3 eighths: 3 * (1/8) * (2/3) = 2/8 = 1/4
      const tuplet = item as DemoTuplet;
      const writtenDuration = tuplet.elements.reduce(
        (sum, el) => sum + el.duration.numerator / el.duration.denominator, 0
      );
      return writtenDuration * (tuplet.ratio.normal / tuplet.ratio.actual);
    }
    return (item as DemoElement).duration.numerator / (item as DemoElement).duration.denominator;
  };

  // Load a demo song
  const loadDemoSong = useCallback((songKey: keyof typeof DEMO_SONGS) => {
    const song = DEMO_SONGS[songKey];
    const newComposition = createComposition(song.title, {
      timeSignature: song.timeSignature,
      keySignature: song.keySignature,
    });

    // Group elements into measures based on time signature
    const beatsPerMeasure = song.timeSignature.numerator / song.timeSignature.denominator;
    const measures: Measure[] = [];
    let currentMeasure: Measure = createMeasure(1);
    let currentDuration = 0;

    song.elements.forEach((item) => {
      const elementDuration = getElementDuration(item);

      // Check if adding this element would exceed measure capacity
      if (currentDuration + elementDuration > beatsPerMeasure + 0.001) {
        measures.push(currentMeasure);
        currentMeasure = createMeasure(measures.length + 1);
        currentDuration = 0;
      }

      // Check if it's a tuplet or regular element
      if ('isTuplet' in item && item.isTuplet) {
        // Create tuplet with inner note elements
        const tuplet = item as DemoTuplet;
        const tupletNotes = tuplet.elements.map(el => createNoteElement(el));
        currentMeasure.elements.push(createTuplet(tupletNotes, tuplet.ratio));
      } else {
        // Regular note or chord
        const element = item as DemoElement;
        currentMeasure.elements.push(createNoteElement(element));
      }
      currentDuration += elementDuration;

      // If measure is full, start new one
      if (currentDuration >= beatsPerMeasure - 0.001) {
        measures.push(currentMeasure);
        currentMeasure = createMeasure(measures.length + 1);
        currentDuration = 0;
      }
    });

    // Add any remaining elements
    if (currentMeasure.elements.length > 0) {
      measures.push(currentMeasure);
    }

    newComposition.tracks[0].parts[0].voices[0].measures = measures;

    // Add pedal events if present
    if ('pedalEvents' in song && song.pedalEvents) {
      newComposition.pedalEvents = song.pedalEvents as PedalEvent[];
    }

    // Add tempo events if present
    if ('tempoEvents' in song && song.tempoEvents) {
      newComposition.tempoEvents = song.tempoEvents as TempoEvent[];
    }

    // Set tempo if specified
    if (song.tempo) {
      newComposition.tempo = song.tempo;
    }

    setComposition(newComposition);
  }, [setComposition]);

  // Handle MIDI file import
  const handleMidiImport = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const result = transcribeMidi(buffer);
      const imported = toComposition(result, file.name.replace(/\.mid$/i, '').replace(/\.midi$/i, ''));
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
    <div className="notation-editor">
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
              {TIME_SIGNATURES.map(ts => (
                <button
                  key={`${ts.numerator}/${ts.denominator}`}
                  onClick={() => {
                    updateTimeSignature(ts);
                    setShowTimeSigPicker(false);
                  }}
                >
                  {ts.numerator}/{ts.denominator}
                </button>
              ))}
            </div>
          )}

          {/* Key Signature Picker */}
          <button
            className="sig-btn"
            onClick={() => setShowKeySigPicker(!showKeySigPicker)}
          >
            {KEY_SIGNATURES.find(k => k.fifths === composition?.keySignature.fifths)?.name ?? 'C'}
          </button>
          {showKeySigPicker && (
            <div className="picker-dropdown">
              {KEY_SIGNATURES.map(ks => (
                <button
                  key={ks.fifths}
                  onClick={() => {
                    updateKeySignature({ fifths: ks.fifths, mode: 'major' });
                    setShowKeySigPicker(false);
                  }}
                >
                  {ks.name}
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

        {/* Tempo Control */}
        <div className="tempo-control" style={{ marginLeft: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
          <label style={{ fontSize: 12, color: '#666' }}>BPM:</label>
          <input
            type="number"
            min={40}
            max={240}
            value={composition?.tempo ?? 120}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val >= 40 && val <= 240) {
                updateTempo(val);
              }
            }}
            disabled={isPlaying}
            style={{
              width: 50,
              padding: '4px 6px',
              border: '1px solid #ccc',
              borderRadius: 4,
              fontSize: 13,
              textAlign: 'center',
            }}
          />
        </div>

        {/* Metronome Toggle */}
        <button
          className={`sig-btn ${metronomeEnabled ? 'active' : ''}`}
          onClick={() => setMetronomeEnabled(!metronomeEnabled)}
          disabled={isPlaying}
          style={{
            marginLeft: 4,
            background: metronomeEnabled ? '#4caf50' : '#e0e0e0',
            color: metronomeEnabled ? '#fff' : '#333',
            border: 'none',
            fontWeight: metronomeEnabled ? 'bold' : 'normal',
          }}
          title="Toggle metronome"
        >
          Metronome
        </button>

        {/* Instrument Selector */}
        <select
          value={selectedInstrument}
          onChange={(e) => handleInstrumentChange(e.target.value as InstrumentType)}
          disabled={isPlaying || isInstrumentLoading}
          style={{
            marginLeft: 8,
            padding: '4px 8px',
            border: '1px solid #ccc',
            borderRadius: 4,
            fontSize: 13,
            cursor: isPlaying || isInstrumentLoading ? 'not-allowed' : 'pointer',
            opacity: isInstrumentLoading ? 0.6 : 1,
          }}
          title="Select instrument"
        >
          <option value="piano">Piano</option>
          <option value="electric-piano">Electric Piano</option>
          <option value="organ">Organ</option>
          <option value="strings">Strings</option>
          <option value="synth">Synth</option>
        </select>
        {isInstrumentLoading && (
          <span style={{ marginLeft: 4, fontSize: 12, color: '#666' }}>Loading...</span>
        )}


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
          <ExportDropdown composition={composition} svgRef={svgRef} />
        )}

        {/* Demo buttons */}
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('featureTest')}
          style={{ marginLeft: 8, background: '#ff6f00', color: '#fff', border: 'none', fontWeight: 'bold' }}
        >
          Feature Test
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('happyBirthday')}
          style={{ marginLeft: 4, background: '#2e7d32', color: '#fff', border: 'none' }}
        >
          Happy Birthday
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('interstellar')}
          style={{ marginLeft: 4, background: '#1a237e', color: '#fff', border: 'none' }}
        >
          Interstellar
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('youCanBecomeAHero')}
          style={{ marginLeft: 4, background: '#c62828', color: '#fff', border: 'none' }}
        >
          Hero Academia
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('lilium')}
          style={{ marginLeft: 4, background: '#7b1fa2', color: '#fff', border: 'none' }}
        >
          Lilium
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('loneliness')}
          style={{ marginLeft: 4, background: '#455a64', color: '#fff', border: 'none' }}
        >
          Loneliness
        </button>
        <button
          className="sig-btn"
          onClick={() => loadDemoSong('vogelImKafig')}
          style={{ marginLeft: 4, background: '#5d4037', color: '#fff', border: 'none' }}
        >
          Vogel im Käfig
        </button>

        {/* Piano toggle button */}
        <button
          className={`sig-btn ${showPiano ? 'active' : ''}`}
          onClick={() => setShowPiano(!showPiano)}
          style={{
            marginLeft: 8,
            background: showPiano ? '#9c27b0' : '#e0e0e0',
            color: showPiano ? '#fff' : '#333',
            border: 'none',
            fontWeight: showPiano ? 'bold' : 'normal',
          }}
          title="Toggle virtual piano keyboard"
        >
          Piano
        </button>

        {/* Rhythm Tapper toggle button */}
        <button
          className={`sig-btn ${showRhythmTapper ? 'active' : ''}`}
          onClick={() => setShowRhythmTapper(!showRhythmTapper)}
          style={{
            marginLeft: 4,
            background: showRhythmTapper ? '#e91e63' : '#e0e0e0',
            color: showRhythmTapper ? '#fff' : '#333',
            border: 'none',
            fontWeight: showRhythmTapper ? 'bold' : 'normal',
          }}
          title="Toggle rhythm tapper"
        >
          Rhythm
        </button>

        {/* Humming Recorder toggle button */}
        <button
          className={`sig-btn ${showHumming ? 'active' : ''}`}
          onClick={() => setShowHumming(!showHumming)}
          style={{
            marginLeft: 4,
            background: showHumming ? '#00bcd4' : '#e0e0e0',
            color: showHumming ? '#fff' : '#333',
            border: 'none',
            fontWeight: showHumming ? 'bold' : 'normal',
          }}
          title="Toggle humming recorder"
        >
          Hum
        </button>

        <span className="title">{composition?.title ?? 'New Composition'}</span>
      </div>

      {/* Toolbar */}
      <Toolbar
        selectedDuration={selectedDuration}
        onDurationSelect={setSelectedDuration}
        isRestMode={isRestMode}
        onRestModeToggle={() => setIsRestMode(!isRestMode)}
        isDotted={isDotted}
        onDottedToggle={() => setIsDotted(!isDotted)}
      />

      {/* Chord Palette */}
      <ChordPalette selected={chordType} onSelect={setChordType} />

      {/* Articulation Palette */}
      <ArticulationPalette
        selectedElementId={selectedElementId}
        currentArticulations={getSelectedElementArticulations()}
        onToggleArticulation={handleToggleArticulation}
      />

      {/* Dynamics Palette */}
      <DynamicsPalette
        selectedElementId={selectedElementId}
        currentDynamic={getSelectedElementDynamic()}
        onSelectDynamic={handleSelectDynamic}
      />

      {/* Hairpin Palette */}
      <HairpinPalette
        selectedElementId={selectedElementId}
        selectedElementBeat={getSelectedElementBeat()}
        pendingHairpin={pendingHairpin}
        onStartHairpin={handleStartHairpin}
        onCancelHairpin={handleCancelHairpin}
        onCompleteHairpin={handleCompleteHairpin}
      />

      {/* Score */}
      <div className="score-container">
        <ScoreView
          composition={composition}
          width={800}
          highlightedElementId={playingElementId}
          selectedElementId={selectedElementId}
          onStaffClick={handleStaffClick}
          onNoteClick={handleNoteClick}
          onRenderComplete={handleRenderComplete}
          svgRef={svgRef}
        />
      </div>

      {/* Virtual Piano Keyboard */}
      {showPiano && (
        <PianoKeyboard
          onNoteInput={handlePianoInput}
          disabled={isPlaying}
        />
      )}

      {/* Rhythm Tapper */}
      {showRhythmTapper && (
        <RhythmTapper
          onRhythmInput={handleRhythmInput}
          initialBPM={composition?.tempo ?? 120}
          disabled={isPlaying}
        />
      )}

      {/* Humming Recorder */}
      {showHumming && !showHummingReview && (
        <HummingRecorder
          onRecordingComplete={handleHummingComplete}
          onNoteDetected={handlePianoInput}
          disabled={isPlaying}
        />
      )}

      {/* Humming Review */}
      {showHummingReview && hummingDetectedNotes && (
        <div className="humming-review-container">
          {hummingQualityWarning && (
            <div className="quality-warning">
              {hummingQualityWarning}
            </div>
          )}
          <HummingReview
            detectedNotes={hummingDetectedNotes}
            onAccept={handleReviewAccept}
            onCancel={handleReviewCancel}
            defaultDuration={selectedDuration}
            bpm={composition?.tempo ?? 120}
          />
        </div>
      )}

      {/* Debug Panel - Note Count Verification */}
      {showDebugPanel && (
        <div
          style={{
            position: 'fixed',
            bottom: 10,
            right: 10,
            background: '#1a1a2e',
            color: '#eee',
            padding: '12px 16px',
            borderRadius: 8,
            fontSize: 13,
            fontFamily: 'monospace',
            boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
            zIndex: 1000,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 'bold', color: '#4fc3f7' }}>Note Count Debug</span>
            <button
              onClick={() => setShowDebugPanel(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#888',
                cursor: 'pointer',
                fontSize: 16,
                padding: 0,
              }}
            >
              ×
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px' }}>
            <span style={{ color: '#aaa' }}>Model:</span>
            <span style={{ color: '#fff', fontWeight: 'bold' }}>{totalNotesInModel()}</span>
            <span style={{ color: '#aaa' }}>Rendered:</span>
            <span style={{ color: '#fff', fontWeight: 'bold' }}>{notesRenderedCount}</span>
            <span style={{ color: '#aaa' }}>Played:</span>
            <span style={{ color: '#fff', fontWeight: 'bold' }}>{notesPlayedCount}</span>
          </div>
          {!isPlaying && !isPaused && notesPlayedCount > 0 && (
            <div
              style={{
                marginTop: 8,
                padding: '4px 8px',
                borderRadius: 4,
                background: totalNotesInModel() === notesRenderedCount && notesRenderedCount === notesPlayedCount
                  ? '#2e7d32'
                  : '#c62828',
                textAlign: 'center',
                fontWeight: 'bold',
              }}
            >
              {totalNotesInModel() === notesRenderedCount && notesRenderedCount === notesPlayedCount
                ? '✓ All counts match!'
                : '✗ Counts mismatch'}
            </div>
          )}
        </div>
      )}

      {/* Toggle debug panel button (when hidden) */}
      {!showDebugPanel && (
        <button
          onClick={() => setShowDebugPanel(true)}
          style={{
            position: 'fixed',
            bottom: 10,
            right: 10,
            background: '#1a1a2e',
            color: '#4fc3f7',
            border: 'none',
            padding: '8px 12px',
            borderRadius: 4,
            fontSize: 12,
            cursor: 'pointer',
            fontFamily: 'monospace',
          }}
        >
          Debug
        </button>
      )}
    </div>
  );
}
