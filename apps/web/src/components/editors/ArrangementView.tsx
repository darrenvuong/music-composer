import { useCallback, useMemo, useRef } from 'react';
import { useCompositionStore, calculateArrangementDuration, getNextSectionColor } from 'music-engine';
import { SectionBlock } from './SectionBlock';
import { SectionEditor } from './SectionEditor';
import './ArrangementView.css';

const BEAT_WIDTH = 20; // Pixels per beat
const TRACK_HEIGHT = 40;

interface ArrangementViewProps {
  selectedSectionId?: string;
  onSectionSelect?: (sectionId: string | null) => void;
}

export function ArrangementView({
  selectedSectionId,
  onSectionSelect,
}: ArrangementViewProps) {
  const timelineRef = useRef<HTMLDivElement>(null);

  const composition = useCompositionStore(s => s.composition);
  const sections = composition?.sections || [];
  const arrangement = composition?.arrangement || { blocks: [] };
  const timeSignature = composition?.timeSignature || { numerator: 4, denominator: 4 };

  const addSection = useCompositionStore(s => s.addSection);
  const addArrangementBlock = useCompositionStore(s => s.addArrangementBlock);
  const moveArrangementBlock = useCompositionStore(s => s.moveArrangementBlock);
  const deleteArrangementBlock = useCompositionStore(s => s.deleteArrangementBlock);

  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);
  const totalDuration = calculateArrangementDuration(arrangement, sections, timeSignature);
  const timelineWidth = Math.max((totalDuration + 32) * BEAT_WIDTH, 800);

  const sectionMap = useMemo(() => new Map(sections.map(s => [s.id, s])), [sections]);

  const handleTimelineClick = useCallback((e: React.MouseEvent) => {
    if (!timelineRef.current) return;
    // Check if click was on a block (don't deselect)
    if ((e.target as HTMLElement).closest('.section-block')) return;

    // Clicking empty space deselects
    onSectionSelect?.(null);
  }, [onSectionSelect]);

  const handleBlockMove = useCallback((blockId: string, newPositionBeats: number) => {
    // Snap to beat grid
    const snappedPosition = Math.max(0, Math.round(newPositionBeats));
    moveArrangementBlock(blockId, snappedPosition);
  }, [moveArrangementBlock]);

  const handleAddSection = useCallback(() => {
    const color = getNextSectionColor(sections);
    const startMeasure = 0;
    const lengthMeasures = 4;
    const sectionId = addSection(`Section ${sections.length + 1}`, startMeasure, lengthMeasures, color);

    // Also add to arrangement at first available spot
    addArrangementBlock(sectionId, totalDuration);
    onSectionSelect?.(sectionId);
  }, [sections, addSection, addArrangementBlock, totalDuration, onSectionSelect]);

  const selectedSection = selectedSectionId ? sectionMap.get(selectedSectionId) : undefined;

  // Generate measure markers array
  const measureMarkerCount = Math.ceil(timelineWidth / (beatsPerMeasure * BEAT_WIDTH));
  const measureMarkers = useMemo(() => {
    return Array.from({ length: measureMarkerCount }, (_, i) => i);
  }, [measureMarkerCount]);

  // Guard against no composition
  if (!composition) {
    return (
      <div className="arrangement-view arrangement-view-empty">
        <p>No composition loaded</p>
      </div>
    );
  }

  return (
    <div className="arrangement-view">
      <div className="arrangement-toolbar">
        <button onClick={handleAddSection} className="add-section-btn">
          + Add Section
        </button>
        <span className="arrangement-info">
          {sections.length} section(s), {totalDuration} beats
        </span>
      </div>

      <div className="arrangement-main">
        <div
          ref={timelineRef}
          className="arrangement-timeline"
          style={{ width: timelineWidth }}
          onClick={handleTimelineClick}
        >
          {/* Beat markers */}
          <div className="beat-markers">
            {measureMarkers.map(measureIndex => (
              <div key={measureIndex} className="measure-marker-group">
                {/* Measure line */}
                <div
                  className="beat-marker measure"
                  style={{ left: measureIndex * beatsPerMeasure * BEAT_WIDTH }}
                >
                  <span className="measure-number">{measureIndex + 1}</span>
                </div>
                {/* Beat lines within measure */}
                {Array.from({ length: beatsPerMeasure - 1 }, (_, beatOffset) => (
                  <div
                    key={`${measureIndex}-${beatOffset}`}
                    className="beat-marker"
                    style={{
                      left: (measureIndex * beatsPerMeasure + beatOffset + 1) * BEAT_WIDTH,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Section blocks */}
          <div className="arrangement-blocks">
            {arrangement.blocks.map(block => {
              const section = sectionMap.get(block.sectionId);
              if (!section) return null;

              const width = section.lengthMeasures * beatsPerMeasure * BEAT_WIDTH;
              const x = block.positionBeats * BEAT_WIDTH;

              return (
                <SectionBlock
                  key={block.id}
                  block={block}
                  section={section}
                  x={x}
                  width={width}
                  height={TRACK_HEIGHT}
                  isSelected={block.sectionId === selectedSectionId}
                  beatWidth={BEAT_WIDTH}
                  onClick={() => onSectionSelect?.(block.sectionId)}
                  onMove={(newX) => handleBlockMove(block.id, newX / BEAT_WIDTH)}
                  onDelete={() => deleteArrangementBlock(block.id)}
                />
              );
            })}
          </div>
        </div>

        {/* Section editor panel */}
        {selectedSection && (
          <SectionEditor
            section={selectedSection}
            onClose={() => onSectionSelect?.(null)}
          />
        )}
      </div>
    </div>
  );
}
