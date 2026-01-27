import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  useWindowDimensions,
  ActivityIndicator,
  Text,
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
  createMeasure,
} from 'music-engine';
import type { Duration, TimeSignature, KeySignature } from 'types';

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

  // Initialize composition if not set - create with one empty measure
  useEffect(() => {
    if (!composition) {
      const newComposition = createComposition('New Composition', {
        timeSignature: { numerator: 4, denominator: 4 },
        keySignature: { fifths: 0, mode: 'major' },
      });
      // Add initial empty measure so there's something to render
      const initialMeasure = createMeasure(1);
      newComposition.tracks[0].parts[0].voices[0].measures = [initialMeasure];
      setComposition(newComposition);
    }
  }, [composition, setComposition]);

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

  // Picker visibility
  const [showTimeSigPicker, setShowTimeSigPicker] = useState(false);
  const [showKeySigPicker, setShowKeySigPicker] = useState(false);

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
  const handleNotePlacement = useCallback((event: NotePlacementEvent, duration: Duration) => {
    console.log('handleNotePlacement called:', { event, duration });
    if (!composition) {
      console.log('No composition!');
      return;
    }

    // Get first track/part/voice IDs
    const track = composition.tracks[0];
    const part = track?.parts[0];
    const voice = part?.voices[0];
    console.log('Track/Part/Voice:', { track: !!track, part: !!part, voice: !!voice });

    if (!track || !part || !voice) {
      console.warn('Cannot place note: missing hierarchy');
      return;
    }

    // Get measure at cursor position
    let measure = voice.measures[event.measureIndex];

    // If measure doesn't exist, create it first
    if (!measure) {
      console.log(`Creating missing measure at index ${event.measureIndex}`);
      // Create all measures up to and including the target index
      while (voice.measures.length <= event.measureIndex) {
        const newMeasure = createMeasure(voice.measures.length + 1);
        addMeasure(track.id, part.id, voice.id, newMeasure);
      }
      // Re-fetch measure after creation
      measure = voice.measures[event.measureIndex];
    }

    if (!measure) {
      console.warn('Cannot place note: measure creation failed');
      return;
    }

    // Create note or rest
    const element = event.isRest
      ? createRest(duration)
      : createNote(event.pitch, duration);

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

  // Show loading while fonts load
  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading music fonts...</Text>
      </SafeAreaView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaView style={styles.container}>
        {/* Header with signature buttons */}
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

        {/* Score view - receives cursor as props */}
        <View style={styles.scoreContainer}>
          <ScoreView
            composition={composition}
            width={width - 20}
            selectedDuration={effectiveDuration()}
            isRestMode={isRestMode}
            cursor={cursor}
            cursorActions={cursorActions}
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
});
