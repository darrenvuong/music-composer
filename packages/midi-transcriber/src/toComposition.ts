/**
 * Converter from TranscriptionResult to Composition.
 *
 * Transforms MIDI transcription data (with ties, dynamics, tuplets) into a
 * playable music-engine Composition that can be rendered and played back.
 */

import type { TranscriptionResult } from './transcriber';
import type { MIDINote } from './types';
import type { TieInfo } from './tieDetector';
import type { DynamicMarking } from './dynamicsMapper';
import type { TupletInfo } from './tupletDetector';
import type {
  Composition,
  Duration,
  Pitch,
  Note,
  Chord,
  Rest,
  Tuplet,
  Measure,
  NoteElement,
  Dynamic,
  TimeSignature,
  TempoEvent,
  TimeSignatureEvent,
  VolumeEvent,
  PedalEvent,
} from 'types';
import { createTrack, generateId } from 'music-engine/factories';
import { gmProgramToInstrumentId } from './gmInstrumentMap';

/**
 * Standard note values in ticks at 480 PPQ.
 * Used for duration matching.
 */
const STANDARD_DURATIONS: Array<{ ticks: number; duration: Duration; name: string }> = [
  { ticks: 1920, duration: { numerator: 1, denominator: 1 }, name: 'whole' },
  { ticks: 1440, duration: { numerator: 3, denominator: 4 }, name: 'dotted half' },
  { ticks: 960, duration: { numerator: 1, denominator: 2 }, name: 'half' },
  { ticks: 720, duration: { numerator: 3, denominator: 8 }, name: 'dotted quarter' },
  { ticks: 480, duration: { numerator: 1, denominator: 4 }, name: 'quarter' },
  { ticks: 360, duration: { numerator: 3, denominator: 16 }, name: 'dotted eighth' },
  { ticks: 240, duration: { numerator: 1, denominator: 8 }, name: 'eighth' },
  { ticks: 180, duration: { numerator: 3, denominator: 32 }, name: 'dotted 16th' },
  { ticks: 120, duration: { numerator: 1, denominator: 16 }, name: '16th' },
  { ticks: 60, duration: { numerator: 1, denominator: 32 }, name: '32nd' },
  { ticks: 30, duration: { numerator: 1, denominator: 64 }, name: '64th' },
];

/**
 * Convert MIDI ticks to Duration fraction.
 * Finds the closest standard note value.
 */
export function ticksToDuration(durationTicks: number, ppq: number): Duration {
  // Scale to standard 480 PPQ
  const normalizedTicks = (durationTicks / ppq) * 480;

  // Find closest standard duration
  let bestMatch = STANDARD_DURATIONS[0];
  let bestDiff = Math.abs(normalizedTicks - bestMatch.ticks);

  for (const candidate of STANDARD_DURATIONS) {
    const diff = Math.abs(normalizedTicks - candidate.ticks);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestMatch = candidate;
    }
  }

  return bestMatch.duration;
}

/**
 * Map pitch class (0-11) to step and alter.
 */
const PITCH_CLASS_MAP: Array<{ step: Pitch['step']; alter: Pitch['alter'] }> = [
  { step: 'C', alter: 0 },   // 0
  { step: 'C', alter: 1 },   // 1 - C#
  { step: 'D', alter: 0 },   // 2
  { step: 'D', alter: 1 },   // 3 - D#
  { step: 'E', alter: 0 },   // 4
  { step: 'F', alter: 0 },   // 5
  { step: 'F', alter: 1 },   // 6 - F#
  { step: 'G', alter: 0 },   // 7
  { step: 'G', alter: 1 },   // 8 - G#
  { step: 'A', alter: 0 },   // 9
  { step: 'A', alter: 1 },   // 10 - A#
  { step: 'B', alter: 0 },   // 11
];

/**
 * Convert MIDI note number to Pitch.
 */
export function midiToPitch(midi: number): Pitch {
  const octave = Math.floor(midi / 12) - 1;
  const pitchClass = midi % 12;
  const { step, alter } = PITCH_CLASS_MAP[pitchClass];
  return { step, octave, alter: alter || undefined };
}

/**
 * Build tie lookup maps from TieInfo array.
 */
function buildTieMaps(ties: TieInfo[]): {
  tieStarts: Set<string>;
  tieEnds: Set<string>;
} {
  const tieStarts = new Set<string>();
  const tieEnds = new Set<string>();

  for (const tie of ties) {
    tieStarts.add(tie.startNoteId);
    tieEnds.add(tie.endNoteId);
  }

  return { tieStarts, tieEnds };
}

/**
 * Build dynamics lookup map from DynamicMarking array.
 * Maps note ID → Dynamic marking.
 */
function buildDynamicsMap(dynamics: DynamicMarking[]): Map<string, Dynamic> {
  const map = new Map<string, Dynamic>();
  for (const dm of dynamics) {
    map.set(dm.noteId, dm.dynamic);
  }
  return map;
}

/**
 * Build tuplet lookup map from TupletInfo array.
 * Maps note ID → TupletInfo that contains it.
 */
function buildTupletMap(tuplets: TupletInfo[]): Map<string, TupletInfo> {
  const map = new Map<string, TupletInfo>();
  for (const tuplet of tuplets) {
    for (const noteId of tuplet.noteIds) {
      map.set(noteId, tuplet);
    }
  }
  return map;
}

/**
 * Group notes that start at the same time into chords.
 * Notes within a small tick tolerance are considered simultaneous.
 * Uses chained grouping: if note B is within tolerance of note A, and
 * note C is within tolerance of note B, all three are grouped together.
 * This handles arpeggiated chords where notes are played in quick succession.
 * The chord's duration is taken from the longest note in the group.
 */
function groupIntoChords(notes: MIDINote[], tickTolerance: number = 30): MIDINote[][] {
  if (notes.length === 0) return [];

  // Sort by ticks, then by pitch (lowest to highest)
  const sorted = [...notes].sort((a, b) => {
    if (a.ticks !== b.ticks) return a.ticks - b.ticks;
    return a.midi - b.midi;
  });

  const groups: MIDINote[][] = [];
  let currentGroup: MIDINote[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const note = sorted[i];
    // Compare against the FIRST note in the group to prevent chained drift
    // This ensures all notes in a chord are within tolerance of the chord start
    const firstInGroup = currentGroup[0];

    // Notes within tolerance of the first note are part of the same chord
    if (note.ticks - firstInGroup.ticks <= tickTolerance) {
      currentGroup.push(note);
    } else {
      groups.push(currentGroup);
      currentGroup = [note];
    }
  }

  // Push final group
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
}

/**
 * Calculate measure boundaries based on time signature.
 * Returns tick positions where each measure starts.
 */
function getMeasureBoundaries(
  ppq: number,
  timeSig: TimeSignature,
  maxTick: number
): number[] {
  // Ticks per measure = PPQ * (4 / denominator) * numerator
  // e.g., 4/4: 480 * 4 = 1920 ticks per measure
  // e.g., 3/4: 480 * 3 = 1440 ticks per measure
  const ticksPerMeasure = ppq * (4 / timeSig.denominator) * timeSig.numerator;

  const boundaries: number[] = [0];
  let tick = ticksPerMeasure;

  while (tick <= maxTick + ticksPerMeasure) {
    boundaries.push(tick);
    tick += ticksPerMeasure;
  }

  return boundaries;
}

/**
 * Create a Note element.
 */
function createNote(
  pitch: Pitch,
  duration: Duration,
  options?: {
    tieStart?: boolean;
    tieEnd?: boolean;
    velocity?: number;
    dynamic?: Dynamic;
    startBeat?: number;
    durationTicks?: number;
    ppq?: number;
  }
): Note {
  return {
    type: 'note',
    id: generateId('note'),
    pitch,
    duration,
    tieStart: options?.tieStart,
    tieEnd: options?.tieEnd,
    velocity: options?.velocity,
    dynamic: options?.dynamic,
    startBeat: options?.startBeat,
    durationTicks: options?.durationTicks,
    ppq: options?.ppq,
  };
}

/**
 * Create a Chord element.
 */
function createChord(
  pitches: Pitch[],
  duration: Duration,
  options?: {
    tieStart?: boolean;
    tieEnd?: boolean;
    velocity?: number;
    dynamic?: Dynamic;
    startBeat?: number;
    durationTicks?: number;
    ppq?: number;
  }
): Chord {
  return {
    type: 'chord',
    id: generateId('chord'),
    notes: pitches.map(p => ({ pitch: p })),
    duration,
    tieStart: options?.tieStart,
    tieEnd: options?.tieEnd,
    velocity: options?.velocity,
    dynamic: options?.dynamic,
    startBeat: options?.startBeat,
    durationTicks: options?.durationTicks,
    ppq: options?.ppq,
  };
}

/**
 * Create a Tuplet element.
 */
function createTuplet(elements: NoteElement[], ratio: { actual: number; normal: number }): Tuplet {
  return {
    type: 'tuplet',
    id: generateId('tuplet'),
    elements,
    ratio,
    bracket: true,
  };
}

/**
 * Create a Rest element.
 */
function createRest(duration: Duration, startBeat?: number): Rest {
  return {
    type: 'rest',
    id: generateId('rest'),
    duration,
    startBeat,
  };
}

/**
 * Create a Measure.
 */
function createMeasure(number: number, elements: (Note | Rest | Chord | Tuplet)[] = []): Measure {
  return {
    id: generateId('measure'),
    number,
    elements,
  };
}

/**
 * Get the start tick of an element.
 */
function getElementStartTick(element: Note | Rest | Chord | Tuplet, ppq: number): number {
  if (element.type === 'tuplet') {
    // Use first note's startBeat
    const firstEl = element.elements[0];
    return (firstEl.startBeat ?? 0) * ppq;
  }
  return (element.startBeat ?? 0) * ppq;
}

/**
 * Get the duration in ticks of an element.
 */
function getElementDurationTicks(element: Note | Rest | Chord | Tuplet, ppq: number): number {
  if (element.type === 'tuplet') {
    // Sum of all elements' durations (actually use the tuplet's total duration)
    // Tuplet elements have their own durations
    const firstEl = element.elements[0];
    const lastEl = element.elements[element.elements.length - 1];
    const startTick = (firstEl.startBeat ?? 0) * ppq;
    const endTick = (lastEl.startBeat ?? 0) * ppq + (lastEl.durationTicks ?? durationToTicks(lastEl.duration, ppq));
    return endTick - startTick;
  }
  if (element.durationTicks) {
    return element.durationTicks;
  }
  return durationToTicks(element.duration, ppq);
}

/**
 * Convert Duration fraction to ticks.
 */
function durationToTicks(duration: Duration, ppq: number): number {
  // Quarter note = ppq ticks
  // Duration = numerator/denominator where 1/4 = quarter note
  return ppq * 4 * duration.numerator / duration.denominator;
}

/**
 * Fill gaps in a measure with rests.
 * Elements must have startBeat set for this to work correctly.
 */
function fillMeasureWithRests(
  measure: Measure,
  measureStartTick: number,
  measureEndTick: number,
  ppq: number
): void {
  if (measure.elements.length === 0) {
    // Empty measure - add a whole rest (or appropriate rest for the measure duration)
    const measureDurationTicks = measureEndTick - measureStartTick;
    const duration = ticksToDuration(measureDurationTicks, ppq);
    measure.elements.push(createRest(duration, measureStartTick / ppq));
    return;
  }

  // Sort elements by start position
  const sortedElements = [...measure.elements].sort((a, b) => {
    const aStart = getElementStartTick(a, ppq);
    const bStart = getElementStartTick(b, ppq);
    return aStart - bStart;
  });

  const newElements: (Note | Rest | Chord | Tuplet)[] = [];
  let currentTick = measureStartTick;

  for (const element of sortedElements) {
    const elementStart = getElementStartTick(element, ppq);

    // If there's a gap before this element, add a rest
    if (elementStart > currentTick + 5) { // 5 tick tolerance for quantization noise
      const gapTicks = elementStart - currentTick;
      const restDuration = ticksToDuration(gapTicks, ppq);
      newElements.push(createRest(restDuration, currentTick / ppq));
    }

    newElements.push(element);

    // Update current tick to end of this element
    const elementDuration = getElementDurationTicks(element, ppq);
    currentTick = Math.max(currentTick, elementStart + elementDuration);
  }

  // If there's a gap at the end of the measure, add a rest
  if (measureEndTick > currentTick + 5) {
    const gapTicks = measureEndTick - currentTick;
    const restDuration = ticksToDuration(gapTicks, ppq);
    newElements.push(createRest(restDuration, currentTick / ppq));
  }

  // Replace measure elements with new elements including rests
  measure.elements = newElements;
}

/**
 * Build measures from a set of notes.
 * Helper function used for each track in multi-track MIDI files.
 *
 * IMPORTANT: Creates measures for ALL measure boundaries (not just those with notes)
 * to ensure treble and bass staves stay synchronized for grand staff rendering.
 */
function buildMeasuresFromNotes(
  notes: MIDINote[],
  allNotes: MIDINote[],
  ppq: number,
  _timeSignature: { numerator: number; denominator: number },
  tieStarts: Set<string>,
  tieEnds: Set<string>,
  dynamicsMap: Map<string, Dynamic>,
  tupletMap: Map<string, TupletInfo>,
  measureBoundaries: number[]
): Measure[] {
  // Group notes into chords
  const noteGroups = groupIntoChords(notes);

  // Calculate total number of measures needed (based on boundaries, not just notes)
  // measureBoundaries has N+1 entries for N measures (start tick of each measure + end)
  const totalMeasures = Math.max(1, measureBoundaries.length - 1);

  // Create array of empty measures first
  const measures: Measure[] = [];
  for (let i = 0; i < totalMeasures; i++) {
    measures.push(createMeasure(i + 1));
  }

  // Track which tuplets have been processed
  const processedTuplets = new Set<TupletInfo>();

  // Place note groups into their corresponding measures
  for (const group of noteGroups) {
    const startTick = group[0].ticks;

    // Find which measure this group belongs to
    let measureIdx = 0;
    while (
      measureIdx < measureBoundaries.length - 1 &&
      startTick >= measureBoundaries[measureIdx + 1]
    ) {
      measureIdx++;
    }

    // Ensure measure index is valid
    if (measureIdx >= measures.length) {
      measureIdx = measures.length - 1;
    }

    const currentMeasure = measures[measureIdx];

    // Check if this group is part of a tuplet
    const tupletInfo = tupletMap.get(group[0].id);
    if (tupletInfo && !processedTuplets.has(tupletInfo)) {
      // Process entire tuplet
      processedTuplets.add(tupletInfo);

      // Find all note groups that belong to this tuplet
      const tupletNotes = tupletInfo.noteIds
        .map(id => allNotes.find(n => n.id === id))
        .filter((n): n is MIDINote => n !== undefined);

      // Group tuplet notes into chords
      const tupletGroups = groupIntoChords(tupletNotes);

      // Create elements for each group in the tuplet
      const tupletElements: NoteElement[] = tupletGroups.map(tGroup => {
        return createNoteOrChord(
          tGroup,
          ppq,
          tieStarts,
          tieEnds,
          dynamicsMap
        );
      });

      const tupletElement = createTuplet(tupletElements, tupletInfo.ratio);
      currentMeasure.elements.push(tupletElement);
    } else if (!tupletInfo) {
      // Regular note or chord (not part of tuplet)
      const element = createNoteOrChord(
        group,
        ppq,
        tieStarts,
        tieEnds,
        dynamicsMap
      );
      currentMeasure.elements.push(element);
    }
    // If tupletInfo exists but was already processed, skip (note is part of processed tuplet)
  }

  // Fill gaps in ALL measures with rests (including empty measures)
  for (let i = 0; i < measures.length; i++) {
    const measureNum = measures[i].number;
    const measureStartTick = measureBoundaries[measureNum - 1] ?? 0;
    const measureEndTick = measureBoundaries[measureNum] ?? measureStartTick + (ppq * 4);
    fillMeasureWithRests(measures[i], measureStartTick, measureEndTick, ppq);
  }

  // Trim trailing empty measures (measures containing only rests)
  while (measures.length > 1) {
    const lastMeasure = measures[measures.length - 1];
    const hasOnlyRests = lastMeasure.elements.every(el => el.type === 'rest');
    if (hasOnlyRests) {
      measures.pop();
    } else {
      break;
    }
  }

  return measures;
}

/**
 * Convert TranscriptionResult to Composition.
 * Supports multi-track MIDI files - creates separate tracks for each MIDI track.
 *
 * @param result - The transcription result from transcribeMidi()
 * @param title - Optional title for the composition
 * @returns A playable Composition
 */
export function toComposition(result: TranscriptionResult, title?: string): Composition {
  const { parsed, meta, keySignature, timeSignature, dynamics, ties, tuplets, pedalEvents, pedalEventsByTrack } = result;
  const { ppq, notes, tempos, timeSignatures, volumeEvents: midiVolumeEvents, trackCount: _trackCount, trackNames, trackInstruments } = parsed;

  // Convert MIDI tempo events to core TempoEvent format
  // Skip the first tempo (used as base tempo) and include all changes
  const tempoEvents: TempoEvent[] = tempos.slice(1).map(t => ({
    type: 'tempo' as const,
    changeType: 'immediate' as const,
    beat: t.ticks / ppq,
    tempo: t.bpm,
  }));

  // Convert MIDI time signature events to core TimeSignatureEvent format
  // Skip the first (used as base time signature) and include all changes
  const timeSignatureEvents: TimeSignatureEvent[] = timeSignatures.slice(1).map(ts => ({
    type: 'timeSignature' as const,
    beat: ts.ticks / ppq,
    numerator: ts.numerator,
    denominator: ts.denominator,
  }));

  // Convert MIDI volume/expression events to core VolumeEvent format per track
  const volumeEventsByTrack = new Map<number, VolumeEvent[]>();
  const allVolumeEvents: VolumeEvent[] = [];
  for (const v of midiVolumeEvents) {
    const ve: VolumeEvent = {
      type: 'volume' as const,
      volumeType: v.type,
      beat: v.ticks / ppq,
      value: v.value,
    };
    allVolumeEvents.push(ve);
    if (!volumeEventsByTrack.has(v.trackIndex)) {
      volumeEventsByTrack.set(v.trackIndex, []);
    }
    volumeEventsByTrack.get(v.trackIndex)!.push(ve);
  }

  // Handle empty MIDI files gracefully
  if (notes.length === 0) {
    return createEmptyComposition(title ?? 'Untitled', timeSignature, keySignature, meta.tempo);
  }

  // Build lookup maps
  const { tieStarts, tieEnds } = buildTieMaps(ties);
  const dynamicsMap = buildDynamicsMap(dynamics);
  const tupletMap = buildTupletMap(tuplets);

  // Calculate measure boundaries based on all notes
  const maxTick = Math.max(...notes.map(n => n.ticks + n.durationTicks));
  const measureBoundaries = getMeasureBoundaries(ppq, timeSignature, maxTick);

  // Group notes by MIDI track
  const notesByTrack = new Map<number, MIDINote[]>();
  for (const note of notes) {
    const trackIdx = note.trackIndex;
    if (!notesByTrack.has(trackIdx)) {
      notesByTrack.set(trackIdx, []);
    }
    notesByTrack.get(trackIdx)!.push(note);
  }

  // Create app tracks
  const tracks: ReturnType<typeof createTrack>[] = [];
  const sortedTrackIndices = Array.from(notesByTrack.keys()).sort((a, b) => a - b);

  // Single-track MIDI: split by pitch into treble/bass staves of one grand staff
  // Multi-track MIDI: each MIDI track becomes a separate app track
  const isSingleTrack = sortedTrackIndices.length === 1;

  if (isSingleTrack) {
    const trackIdx = sortedTrackIndices[0];
    const allTrackNotes = notesByTrack.get(trackIdx)!;
    const trackName = trackNames[trackIdx] || 'Piano';

    // Detect instrument from GM program
    const { programNumber, channel } = trackInstruments?.[trackIdx] ?? { programNumber: 0, channel: 0 };
    const instrumentId = gmProgramToInstrumentId(programNumber, channel);

    // Piano-like instruments (GM 0-7) get grand staff with treble/bass split
    const useGrandStaff = programNumber <= 7 && channel !== 9;

    if (useGrandStaff) {
      // Split notes by pitch: middle C (MIDI 60) is the dividing line
      const MIDDLE_C = 60;
      const trebleNotes = allTrackNotes.filter(n => n.midi >= MIDDLE_C);
      const bassNotes = allTrackNotes.filter(n => n.midi < MIDDLE_C);

      // Build measures for each stave
      const trebleMeasures = buildMeasuresFromNotes(
        trebleNotes,
        notes,
        ppq,
        timeSignature,
        tieStarts,
        tieEnds,
        dynamicsMap,
        tupletMap,
        measureBoundaries
      );

      const bassMeasures = buildMeasuresFromNotes(
        bassNotes,
        notes,
        ppq,
        timeSignature,
        tieStarts,
        tieEnds,
        dynamicsMap,
        tupletMap,
        measureBoundaries
      );

      // Create piano track with grand staff
      const track = createTrack(instrumentId, trackName);

      if (track.staves && track.staves.length >= 2) {
        track.staves[0].voices[0].measures = trebleMeasures; // Treble clef
        track.staves[1].voices[0].measures = bassMeasures;   // Bass clef
      }

      // Assign per-track events (single track gets all events from its MIDI track)
      const trackPedals = pedalEventsByTrack.get(trackIdx);
      if (trackPedals && trackPedals.length > 0) {
        track.pedalEvents = trackPedals;
      }
      const trackVolumes = volumeEventsByTrack.get(trackIdx);
      if (trackVolumes && trackVolumes.length > 0) {
        track.volumeEvents = trackVolumes;
      }

      tracks.push(track);
    } else {
      // Non-piano single-track: single stave
      const measures = buildMeasuresFromNotes(
        allTrackNotes,
        notes,
        ppq,
        timeSignature,
        tieStarts,
        tieEnds,
        dynamicsMap,
        tupletMap,
        measureBoundaries
      );

      const track = createTrack(instrumentId, trackName);
      const pitches = allTrackNotes.map(n => n.midi);
      const avgPitch = pitches.reduce((a, b) => a + b, 0) / pitches.length;
      const clef = avgPitch >= 60 ? 'treble' : 'bass';

      if (track.staves && track.staves.length > 0) {
        track.staves[0].clef = clef;
        track.staves[0].voices[0].measures = measures;
        // Use only first stave for single-stave instruments
        if (track.staves.length > 1) {
          track.staves = [track.staves[0]];
        }
      }

      // Assign per-track events
      const trackPedals = pedalEventsByTrack.get(trackIdx);
      if (trackPedals && trackPedals.length > 0) {
        track.pedalEvents = trackPedals;
      }
      const trackVolumes = volumeEventsByTrack.get(trackIdx);
      if (trackVolumes && trackVolumes.length > 0) {
        track.volumeEvents = trackVolumes;
      }

      tracks.push(track);
    }
  } else {
    // Multi-track MIDI: each track becomes a separate app track
    for (const trackIdx of sortedTrackIndices) {
      const trackNotes = notesByTrack.get(trackIdx)!;
      const trackName = trackNames[trackIdx] || `Track ${trackIdx + 1}`;

      // Build measures for this track
      const measures = buildMeasuresFromNotes(
        trackNotes,
        notes,
        ppq,
        timeSignature,
        tieStarts,
        tieEnds,
        dynamicsMap,
        tupletMap,
        measureBoundaries
      );

      // Detect instrument from GM program
      const { programNumber, channel } = trackInstruments?.[trackIdx] ?? { programNumber: 0, channel: 0 };
      const instrumentId = gmProgramToInstrumentId(programNumber, channel);

      // Determine clef based on pitch range
      const pitches = trackNotes.map(n => n.midi);
      const avgPitch = pitches.reduce((a, b) => a + b, 0) / pitches.length;
      const clef = avgPitch >= 60 ? 'treble' : 'bass';

      const track = createTrack(instrumentId, trackName);

      // For multi-track, only use the first stave with appropriate clef
      if (track.staves && track.staves.length > 0) {
        track.staves[0].clef = clef;
        track.staves[0].voices[0].measures = measures;
        // Remove the second stave for multi-track (each track is one hand)
        track.staves = [track.staves[0]];
      }

      // Assign per-track events from the corresponding MIDI track
      const trackPedals = pedalEventsByTrack.get(trackIdx);
      if (trackPedals && trackPedals.length > 0) {
        track.pedalEvents = trackPedals;
      }
      const trackVolumes = volumeEventsByTrack.get(trackIdx);
      if (trackVolumes && trackVolumes.length > 0) {
        track.volumeEvents = trackVolumes;
      }

      tracks.push(track);
    }
  }

  // If no tracks were created (shouldn't happen), create an empty one
  if (tracks.length === 0) {
    const track = createTrack('piano', 'Piano');
    if (track.staves && track.staves.length > 0) {
      track.staves[0].voices[0].measures = [createMeasure(1)];
      if (track.staves.length > 1) {
        track.staves[1].voices[0].measures = [createMeasure(1)];
      }
    }
    tracks.push(track);
  }

  const now = new Date().toISOString();

  // For multi-track MIDIs, events live on each track (not global) to prevent
  // cross-track contamination. For single-track, keep global events too
  // (identical to the track's events) for backward compatibility.
  const isMultiTrack = !isSingleTrack;

  return {
    schemaVersion: 1,
    id: generateId('composition'),
    title: title ?? 'Untitled',
    timeSignature,
    keySignature: keySignature ?? { fifths: 0, mode: 'major' },
    tempo: meta.tempo,
    tracks,
    pedalEvents: isMultiTrack ? undefined : (pedalEvents.length > 0 ? pedalEvents : undefined),
    tempoEvents: tempoEvents.length > 0 ? tempoEvents : undefined,
    timeSignatureEvents: timeSignatureEvents.length > 0 ? timeSignatureEvents : undefined,
    volumeEvents: isMultiTrack ? undefined : (allVolumeEvents.length > 0 ? allVolumeEvents : undefined),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Create a Note or Chord from a group of MIDINotes.
 */
function createNoteOrChord(
  group: MIDINote[],
  ppq: number,
  tieStarts: Set<string>,
  tieEnds: Set<string>,
  dynamicsMap: Map<string, Dynamic>
): Note | Chord {
  const firstNote = group[0];

  // Use the longest duration from the group (chord notes may have different durations)
  const longestDurationTicks = Math.max(...group.map(n => n.durationTicks));
  const duration = ticksToDuration(longestDurationTicks, ppq);

  // Calculate startBeat from ticks
  const startBeat = firstNote.ticks / ppq;

  // Use first note's ID for tie/dynamic lookups
  const tieStart = tieStarts.has(firstNote.id);
  const tieEnd = tieEnds.has(firstNote.id);
  const dynamic = dynamicsMap.get(firstNote.id);

  // Use the highest velocity from the group
  const velocity = Math.round(Math.max(...group.map(n => n.velocity)) * 127);

  if (group.length === 1) {
    // Single note
    return createNote(midiToPitch(firstNote.midi), duration, {
      tieStart,
      tieEnd,
      velocity,
      dynamic,
      startBeat,
      durationTicks: longestDurationTicks,
      ppq,
    });
  } else {
    // Chord
    const pitches = group.map(n => midiToPitch(n.midi));
    return createChord(pitches, duration, {
      tieStart,
      tieEnd,
      velocity,
      dynamic,
      startBeat,
      durationTicks: longestDurationTicks,
      ppq,
    });
  }
}

/**
 * Create an empty composition for MIDI files with no notes.
 */
function createEmptyComposition(
  title: string,
  timeSignature: TimeSignature,
  keySignature: { fifths: number; mode: 'major' | 'minor' } | undefined,
  tempo: number
): Composition {
  const now = new Date().toISOString();

  // Create track using factory (creates proper staves structure for piano)
  const track = createTrack('piano', 'Piano');

  // Initialize staves with empty measures
  if (track.staves && track.staves.length > 0) {
    track.staves.forEach((stave) => {
      stave.voices[0].measures = [createMeasure(1)];
    });
  } else {
    track.parts[0].voices[0].measures = [createMeasure(1)];
  }

  return {
    schemaVersion: 1,
    id: generateId('composition'),
    title,
    timeSignature,
    keySignature: keySignature ?? { fifths: 0, mode: 'major' },
    tempo,
    tracks: [track],
    createdAt: now,
    updatedAt: now,
  };
}
