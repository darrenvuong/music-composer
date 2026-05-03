import { useCallback, useState } from 'react';
import {
  getInstrument,
  parsePitchRange,
  shiftPitchByStep,
  pitchToMidi,
  DEFAULT_TEMPO,
} from 'music-engine';
import type {
  Composition,
  Pitch,
  Duration,
  ArticulationType,
  Dynamic,
  MeasureElement,
} from 'types';

interface UseElementEditingArgs {
  selectedElementId: string | null;
  selectedTrackId: string | null;
  composition: Composition | null;
  selectedDuration: Duration;
  findSelectedElement: () => MeasureElement | null;
  updateElementById: (
    id: string,
    updater: (el: MeasureElement) => MeasureElement,
  ) => void;
  deleteElementById: (id: string) => void;
  setSelectedElementId: (id: string | null) => void;
  playNote: (
    pitch: Pitch,
    duration: Duration,
    options: { tempo: number; instrumentId?: string },
  ) => void;
}

/**
 * Mutating operations on the currently-selected score element.
 * Pulls pitch/octave shifting, articulation/dynamic toggling, deletion,
 * and audition playback out of NotationEditor so the component is just wiring.
 */
export function useElementEditing({
  selectedElementId,
  selectedTrackId,
  composition,
  selectedDuration,
  findSelectedElement,
  updateElementById,
  deleteElementById,
  setSelectedElementId,
  playNote,
}: UseElementEditingArgs) {
  const [isPlayingSelected, setIsPlayingSelected] = useState(false);

  const getRange = useCallback(() => {
    const track = composition?.tracks.find((t) => t.id === selectedTrackId);
    const instrument = track?.instrumentId ? getInstrument(track.instrumentId) : undefined;
    const range = instrument?.writtenRange ? parsePitchRange(instrument.writtenRange) : null;
    return { track, range };
  }, [composition, selectedTrackId]);

  const handlePitchShift = useCallback(
    (direction: 1 | -1) => {
      if (!selectedElementId || !composition) return;
      const { track, range } = getRange();
      if (!range) return;

      let newPitchToPlay: Pitch | null = null;

      updateElementById(selectedElementId, (element) => {
        if (element.type === 'note' && 'pitch' in element) {
          const newPitch = shiftPitchByStep(element.pitch, direction, range);
          newPitchToPlay = newPitch;
          return { ...element, pitch: newPitch };
        }
        if (element.type === 'chord' && 'notes' in element) {
          const newNotes = element.notes.map((n) => ({
            ...n,
            pitch: shiftPitchByStep(n.pitch, direction, range),
          }));
          if (newNotes.length > 0) newPitchToPlay = newNotes[0].pitch;
          return { ...element, notes: newNotes };
        }
        return element;
      });

      if (newPitchToPlay) {
        playNote(newPitchToPlay, selectedDuration, {
          tempo: composition.tempo ?? DEFAULT_TEMPO,
          instrumentId: track?.instrumentId,
        });
      }
    },
    [selectedElementId, composition, updateElementById, playNote, selectedDuration, getRange],
  );

  const handleOctaveShift = useCallback(
    (direction: 1 | -1) => {
      if (!selectedElementId || !composition) return;
      const { range } = getRange();
      if (!range) return;

      updateElementById(selectedElementId, (element) => {
        if (element.type === 'note' && 'pitch' in element) {
          const newPitch: Pitch = { ...element.pitch, octave: element.pitch.octave + direction };
          const midi = pitchToMidi(newPitch);
          if (midi >= range.low && midi <= range.high) {
            return { ...element, pitch: newPitch };
          }
        }
        if (element.type === 'chord' && 'notes' in element) {
          const newNotes = element.notes.map((n) => {
            const newPitch: Pitch = { ...n.pitch, octave: n.pitch.octave + direction };
            const midi = pitchToMidi(newPitch);
            return midi >= range.low && midi <= range.high ? { ...n, pitch: newPitch } : n;
          });
          return { ...element, notes: newNotes };
        }
        return element;
      });
    },
    [selectedElementId, composition, updateElementById, getRange],
  );

  const handleToggleArticulation = useCallback(
    (articulation: ArticulationType) => {
      if (!selectedElementId) return;
      updateElementById(selectedElementId, (element) => {
        const current = ('articulations' in element ? element.articulations : []) ?? [];
        const next = current.includes(articulation)
          ? current.filter((a) => a !== articulation)
          : [...current, articulation];
        return { ...element, articulations: next };
      });
    },
    [selectedElementId, updateElementById],
  );

  const handleSelectDynamic = useCallback(
    (dynamic: Dynamic | null) => {
      if (!selectedElementId) return;
      updateElementById(selectedElementId, (element) => {
        if (dynamic === null) {
          const { dynamic: _omit, ...rest } = element as { dynamic?: Dynamic };
          return rest as typeof element;
        }
        return { ...element, dynamic };
      });
    },
    [selectedElementId, updateElementById],
  );

  const handleDeleteSelected = useCallback(() => {
    if (!selectedElementId) return;
    deleteElementById(selectedElementId);
    setSelectedElementId(null);
  }, [selectedElementId, deleteElementById, setSelectedElementId]);

  const handlePlaySelected = useCallback(() => {
    if (!selectedElementId || !composition || isPlayingSelected) return;
    const element = findSelectedElement();
    if (!element) return;

    const track = composition.tracks.find((t) => t.id === selectedTrackId);
    const instrumentId = track?.instrumentId;
    const tempo = composition.tempo ?? DEFAULT_TEMPO;
    const quarterNoteSecs = 60 / tempo;

    const playFor = (duration: Duration) => {
      const seconds = (duration.numerator / duration.denominator) * quarterNoteSecs * 4;
      setIsPlayingSelected(true);
      setTimeout(() => setIsPlayingSelected(false), Math.max(seconds * 1000, 300));
    };

    if (element.type === 'note' && 'pitch' in element) {
      playNote(element.pitch, element.duration, { tempo, instrumentId });
      playFor(element.duration);
    } else if (element.type === 'chord' && 'notes' in element) {
      for (const n of element.notes) {
        playNote(n.pitch, element.duration, { tempo, instrumentId });
      }
      playFor(element.duration);
    }
  }, [
    selectedElementId,
    composition,
    findSelectedElement,
    selectedTrackId,
    playNote,
    isPlayingSelected,
  ]);

  return {
    handlePitchShift,
    handleOctaveShift,
    handleToggleArticulation,
    handleSelectDynamic,
    handleDeleteSelected,
    handlePlaySelected,
    isPlayingSelected,
  };
}
