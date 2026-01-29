import { useState, useCallback, useEffect, useRef } from 'react';
import { ScoreView } from './ScoreView';
import { Toolbar } from './Toolbar';
import { ChordPalette } from './ChordPalette';
import { useCompositionStore, createComposition, createMeasure, createNote, createChord, createTuplet } from 'music-engine';
import { useAudio } from '../hooks/useAudio';
import { useCompositionActions } from '../hooks/useCompositionActions';
import { applyDot } from '../utils/musicTheory';
import { DEMO_SONGS } from '../utils/demoSongs';
import { transcribeMidi, toComposition } from 'midi-transcriber';
import type { DemoElement, DemoTuplet } from '../utils/demoSongs';
import type { ChordType } from '../utils/musicTheory';
import type { Duration, Pitch, TimeSignature, Measure, PedalEvent, NoteElement } from 'types';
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

  // Editor state
  const [selectedDuration, setSelectedDuration] = useState<Duration>({ numerator: 1, denominator: 4 });
  const [isRestMode, setIsRestMode] = useState(false);
  const [isDotted, setIsDotted] = useState(false);
  const [chordType, setChordType] = useState<ChordType>('none');

  // Picker visibility
  const [showTimeSigPicker, setShowTimeSigPicker] = useState(false);
  const [showKeySigPicker, setShowKeySigPicker] = useState(false);

  // MIDI import ref
  const midiInputRef = useRef<HTMLInputElement>(null);

  // Hooks
  const { isPlaying, playingElementId, playNote, playComposition, stopPlayback } = useAudio();
  const { composition, appendElement, getScheduledNotes, getPedalEvents } = useCompositionActions();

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
  }, [getEffectiveDuration, isRestMode, chordType, playNote, appendElement, composition?.tempo]);

  // Handle play/stop
  const handlePlayStop = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
    } else {
      const notes = getScheduledNotes();
      if (notes.length > 0) {
        const pedalEvents = getPedalEvents();
        playComposition(notes, {
          tempo: composition?.tempo ?? 120,
          pedalEvents: pedalEvents.length > 0 ? pedalEvents : undefined,
        });
      }
    }
  }, [isPlaying, stopPlayback, getScheduledNotes, getPedalEvents, playComposition, composition?.tempo]);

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

        <button
          className={`play-btn ${isPlaying ? 'active' : ''}`}
          onClick={handlePlayStop}
        >
          {isPlaying ? 'Stop' : 'Play'}
        </button>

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

      {/* Score */}
      <div className="score-container">
        <ScoreView
          composition={composition}
          width={800}
          highlightedElementId={playingElementId}
          onStaffClick={handleStaffClick}
        />
      </div>
    </div>
  );
}
