import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  useWindowDimensions,
  ActivityIndicator,
  Text,
  TouchableOpacity,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ScoreView, loadMusicFonts, areMusicFontsLoaded, useCursor } from 'music-renderer';
import type { NotePlacementEvent } from 'music-renderer';
import {
  Toolbar,
  TimeSignaturePicker,
  TimeSignatureButton,
  KeySignaturePicker,
  KeySignatureButton,
} from 'ui';
import {
  useCompositionStore,
  createComposition,
  createNote,
  createRest,
  createChord,
  createMeasure,
  clearPersistedStorage,
} from 'music-engine';
import {
  initAudio,
  playNote,
  isAudioInitialized,
  playComposition,
  stopPlayback,
  isPlaybackActive,
} from 'audio-bridge';
import type { ScheduledNote } from 'audio-bridge';
import type { Duration, TimeSignature, KeySignature, Note, Pitch } from 'types';

// Chord types for the palette
type ChordType = 'none' | 'major' | 'minor' | 'dom7';

// Semitone intervals for each chord type (from root)
const CHORD_INTERVALS: Record<Exclude<ChordType, 'none'>, number[]> = {
  major: [0, 4, 7],        // root, major 3rd, perfect 5th
  minor: [0, 3, 7],        // root, minor 3rd, perfect 5th
  dom7: [0, 4, 7, 10],     // root, major 3rd, perfect 5th, minor 7th
};

// Note steps in chromatic order for interval calculation
const CHROMATIC_STEPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const STEP_TO_SEMITONE: Record<string, number> = {
  'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11,
};

/**
 * Calculate chord pitches from a root pitch and chord type.
 */
function getChordPitches(root: Pitch, chordType: Exclude<ChordType, 'none'>): Pitch[] {
  const intervals = CHORD_INTERVALS[chordType];
  const rootSemitone = STEP_TO_SEMITONE[root.step] + (root.alter ?? 0);
  const rootMidi = root.octave * 12 + rootSemitone;

  return intervals.map(interval => {
    const midi = rootMidi + interval;
    const octave = Math.floor(midi / 12);
    const semitone = midi % 12;

    // Find the natural note and any alteration
    // Prefer sharps for simplicity
    const chromaticNote = CHROMATIC_STEPS[semitone];
    if (chromaticNote.length === 1) {
      // Natural note
      return { step: chromaticNote as Pitch['step'], octave, alter: 0 };
    } else {
      // Sharp note - use the base note with sharp
      const baseNote = chromaticNote[0] as Pitch['step'];
      return { step: baseNote, octave, alter: 1 };
    }
  });
}

/**
 * Main notation editing screen.
 * Provides:
 * - VexFlow score rendering
 * - Touch-to-note input
 * - Duration selection toolbar
 * - Time/key signature pickers
 *
 * IMPORTANT: This component owns cursor state via useCursor hook.
 * The cursor is passed to ScoreView as props. ScoreView does NOT
 * manage cursor internally - this ensures measure creation works.
 */
export function NotationEditor() {
  const { width } = useWindowDimensions();

  // Initialization state - blocks rendering/input until ready
  const [isInitialized, setIsInitialized] = useState(false);

  // Font loading state
  const [fontsLoaded, setFontsLoaded] = useState(areMusicFontsLoaded());

  // Load fonts on mount
  useEffect(() => {
    if (!fontsLoaded) {
      loadMusicFonts({
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        Bravura: require('../assets/fonts/Bravura.otf'),
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        Academico: require('../assets/fonts/Academico.otf'),
      }).then(() => setFontsLoaded(true));
    }
  }, [fontsLoaded]);

  // Composition store
  const composition = useCompositionStore((state) => state.composition);
  const setComposition = useCompositionStore((state) => state.setComposition);
  const addElement = useCompositionStore((state) => state.addElement);
  const addMeasure = useCompositionStore((state) => state.addMeasure);
  const updateTimeSignature = useCompositionStore((state) => state.updateTimeSignature);
  const updateKeySignature = useCompositionStore((state) => state.updateKeySignature);

  // Clear corrupted persisted storage and initialize fresh composition
  // This runs once on mount to ensure clean state for testing
  useEffect(() => {
    const initFresh = async () => {
      // Clear any corrupted persisted data
      await clearPersistedStorage();

      // Small delay to ensure storage is cleared
      await new Promise(resolve => setTimeout(resolve, 100));

      // Create fresh composition
      const newComposition = createComposition('New Composition', {
        timeSignature: { numerator: 4, denominator: 4 },
        keySignature: { fifths: 0, mode: 'major' },
      });
      // Add initial empty measure so there's something to render
      const initialMeasure = createMeasure(1);
      newComposition.tracks[0].parts[0].voices[0].measures = [initialMeasure];
      setComposition(newComposition);

      // Mark as initialized
      setIsInitialized(true);
    };

    initFresh();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run only once on mount

  // Get measure count for cursor
  const measureCount = composition?.tracks[0]?.parts[0]?.voices[0]?.measures.length ?? 1;

  // Handle new measure creation when cursor advances past last measure
  const handleNeedNewMeasure = useCallback(() => {
    if (!composition) return;

    const track = composition.tracks[0];
    const part = track?.parts[0];
    const voice = part?.voices[0];

    if (!track || !part || !voice) return;

    const newMeasure = createMeasure(voice.measures.length + 1);
    addMeasure(track.id, part.id, voice.id, newMeasure);
  }, [composition, addMeasure]);

  // Cursor state - OWNED by NotationEditor, passed to ScoreView
  const [cursor, cursorActions] = useCursor({
    timeSignature: composition?.timeSignature ?? { numerator: 4, denominator: 4 },
    measureCount,
    autoCreateMeasure: true,
    onNeedNewMeasure: handleNeedNewMeasure,
  });

  // Editor state
  const [selectedDuration, setSelectedDuration] = useState<Duration>({
    numerator: 1,
    denominator: 4, // Default: quarter note
  });
  const [isRestMode, setIsRestMode] = useState(false);
  const [isDotted, setIsDotted] = useState(false);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [chordType, setChordType] = useState<ChordType>('none');

  // Picker visibility
  const [showTimeSigPicker, setShowTimeSigPicker] = useState(false);
  const [showKeySigPicker, setShowKeySigPicker] = useState(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingElementId, setPlayingElementId] = useState<string | null>(null);

  // Get effective duration (apply dotted if enabled)
  const effectiveDuration = useCallback((): Duration => {
    if (!isDotted) return selectedDuration;
    // Dotted = 3/2 of original
    return {
      numerator: selectedDuration.numerator * 3,
      denominator: selectedDuration.denominator * 2,
    };
  }, [selectedDuration, isDotted]);

  // Handle note placement from ScoreView
  const handleNotePlacement = useCallback(async (event: NotePlacementEvent, duration: Duration) => {
    if (!composition) return;

    // Initialize audio on first interaction (required for web browsers)
    if (!isAudioInitialized()) {
      try {
        await initAudio();
      } catch (error) {
        console.warn('Failed to initialize audio:', error);
      }
    }

    // Play the note (unless it's a rest)
    if (!event.isRest) {
      const tempo = composition.tempo ?? 120;
      playNote(event.pitch, duration, { tempo });
    }

    // Get first track/part/voice IDs
    const track = composition.tracks[0];
    const part = track?.parts[0];
    const voice = part?.voices[0];

    if (!track || !part || !voice) {
      console.warn('Cannot place note: missing track/part/voice');
      return;
    }

    // Get measure at cursor position
    let measure = voice.measures[event.measureIndex];

    // If measure doesn't exist, create it first
    if (!measure) {
      while (voice.measures.length <= event.measureIndex) {
        const newMeasure = createMeasure(voice.measures.length + 1);
        addMeasure(track.id, part.id, voice.id, newMeasure);
      }
      measure = voice.measures[event.measureIndex];
    }

    if (!measure) return;

    // Create note, rest, or chord
    let element;
    if (event.isRest) {
      element = createRest(duration);
    } else if (chordType !== 'none') {
      // Create chord from root pitch
      const chordPitches = getChordPitches(event.pitch, chordType);
      element = createChord(
        chordPitches.map(pitch => ({ pitch })),
        duration
      );
    } else {
      element = createNote(event.pitch, duration);
    }

    // Add to composition
    addElement(track.id, part.id, voice.id, measure.id, element);
  }, [composition, addElement, addMeasure]);

  // Handle time signature change
  const handleTimeSignatureChange = useCallback((ts: TimeSignature) => {
    updateTimeSignature(ts);
    // Reset cursor when time signature changes (measure structure changes)
    cursorActions.reset();
  }, [updateTimeSignature, cursorActions]);

  // Handle key signature change
  const handleKeySignatureChange = useCallback((ks: KeySignature) => {
    updateKeySignature(ks);
  }, [updateKeySignature]);

  // Handle element press (selection)
  const handleElementPress = useCallback((elementId: string) => {
    setSelectedElementId(elementId);
  }, []);

  // Handle delete
  const handleDelete = useCallback(() => {
    // TODO: Implement delete selected element
    // For now, just clear selection
    setSelectedElementId(null);
  }, []);

  // Handle play/stop
  const handlePlayStop = useCallback(async () => {
    if (isPlaying) {
      stopPlayback();
      setIsPlaying(false);
      setPlayingElementId(null);
      return;
    }

    if (!composition) return;

    // Initialize audio if needed
    if (!isAudioInitialized()) {
      try {
        await initAudio();
      } catch (error) {
        console.warn('Failed to initialize audio:', error);
        return;
      }
    }

    // Convert composition to scheduled notes
    const measures = composition.tracks[0]?.parts[0]?.voices[0]?.measures ?? [];
    const tempo = composition.tempo ?? 120;
    const quarterNoteSecs = 60 / tempo;

    const scheduledNotes: ScheduledNote[] = [];
    let currentTime = 0;

    for (const measure of measures) {
      for (const element of measure.elements) {
        if (element.type === 'note') {
          const note = element as Note;
          scheduledNotes.push({
            pitch: note.pitch,
            duration: note.duration,
            startTime: currentTime,
            id: note.id, // Include element ID for highlighting
          });
        } else if (element.type === 'chord') {
          // Schedule all notes in chord at the same time
          const chord = element as { type: 'chord'; id: string; notes: { pitch: Pitch }[]; duration: Duration };
          for (const chordNote of chord.notes) {
            scheduledNotes.push({
              pitch: chordNote.pitch,
              duration: chord.duration,
              startTime: currentTime,
              id: chord.id, // All notes share chord ID for highlighting
            });
          }
        }
        // Advance time based on duration (notes, rests, and chords all take time)
        if (element.type === 'note' || element.type === 'rest' || element.type === 'chord') {
          const dur = element.duration;
          const wholeNoteSecs = quarterNoteSecs * 4;
          const durationSecs = (dur.numerator / dur.denominator) * wholeNoteSecs;
          currentTime += durationSecs;
        }
      }
    }

    if (scheduledNotes.length === 0) {
      console.log('No notes to play');
      return;
    }

    setIsPlaying(true);
    setPlayingElementId(null);
    await playComposition(scheduledNotes, {
      tempo,
      onNoteStart: (noteId) => setPlayingElementId(noteId ?? null),
      onComplete: () => {
        setIsPlaying(false);
        setPlayingElementId(null);
      },
    });
  }, [isPlaying, composition]);

  // Show loading while fonts load or initialization pending
  if (!fontsLoaded || !isInitialized) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>
          {!fontsLoaded ? 'Loading music fonts...' : 'Initializing...'}
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaView style={styles.container}>
        {/* Header with signature buttons and play button */}
        <View style={styles.header}>
          <View style={styles.signatureButtons}>
            <TimeSignatureButton
              value={composition?.timeSignature ?? { numerator: 4, denominator: 4 }}
              onPress={() => setShowTimeSigPicker(true)}
            />
            <KeySignatureButton
              value={composition?.keySignature ?? { fifths: 0, mode: 'major' }}
              onPress={() => setShowKeySigPicker(true)}
            />
          </View>
          <TouchableOpacity
            style={[styles.playButton, isPlaying && styles.playButtonActive]}
            onPress={handlePlayStop}
          >
            <Text style={styles.playButtonText}>
              {isPlaying ? 'Stop' : 'Play'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {composition?.title ?? 'New Composition'}
          </Text>
        </View>

        {/* Duration toolbar */}
        <Toolbar
          selectedDuration={selectedDuration}
          onDurationSelect={setSelectedDuration}
          isRestMode={isRestMode}
          onRestModeToggle={() => setIsRestMode(!isRestMode)}
          isDotted={isDotted}
          onDottedToggle={() => setIsDotted(!isDotted)}
          hasSelection={selectedElementId !== null}
          onDelete={handleDelete}
        />

        {/* Chord palette */}
        <View style={styles.chordPalette}>
          <Text style={styles.chordLabel}>Chord:</Text>
          {(['none', 'major', 'minor', 'dom7'] as ChordType[]).map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.chordButton,
                chordType === type && styles.chordButtonActive,
              ]}
              onPress={() => setChordType(type)}
            >
              <Text
                style={[
                  styles.chordButtonText,
                  chordType === type && styles.chordButtonTextActive,
                ]}
              >
                {type === 'none' ? 'Single' : type === 'dom7' ? '7th' : type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Score view - receives cursor as props */}
        <View style={styles.scoreContainer}>
          <ScoreView
            composition={composition}
            width={width - 20}
            selectedDuration={effectiveDuration()}
            isRestMode={isRestMode}
            cursor={cursor}
            cursorActions={cursorActions}
            highlightedElementId={playingElementId}
            onNotePlacement={handleNotePlacement}
            onElementPress={handleElementPress}
          />
        </View>

        {/* Pickers */}
        <TimeSignaturePicker
          value={composition?.timeSignature ?? { numerator: 4, denominator: 4 }}
          onSelect={handleTimeSignatureChange}
          visible={showTimeSigPicker}
          onClose={() => setShowTimeSigPicker(false)}
        />
        <KeySignaturePicker
          value={composition?.keySignature ?? { fifths: 0, mode: 'major' }}
          onSelect={handleKeySignatureChange}
          visible={showKeySigPicker}
          onClose={() => setShowKeySigPicker(false)}
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  signatureButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  playButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginLeft: 12,
  },
  playButtonActive: {
    backgroundColor: '#f44336',
  },
  playButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    textAlign: 'right',
    marginLeft: 12,
  },
  scoreContainer: {
    flex: 1,
    padding: 10,
  },
  chordPalette: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  chordLabel: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
  },
  chordButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f0f0f0',
  },
  chordButtonActive: {
    backgroundColor: '#9C27B0',
  },
  chordButtonText: {
    fontSize: 14,
    color: '#333',
  },
  chordButtonTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
});
