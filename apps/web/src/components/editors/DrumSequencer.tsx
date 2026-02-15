import { useState, useCallback, useMemo } from 'react';
import type { DrumPattern, StepsPerBar, ScheduledNote } from 'types';
import {
  getDrumKit,
  getAllDrumKits,
  togglePatternStep,
  drumPatternToScheduledNotes,
} from 'music-engine';
import { KitSelector } from './KitSelector';
import './DrumSequencer.css';

interface DrumSequencerProps {
  pattern: DrumPattern;
  onPatternChange: (pattern: DrumPattern) => void;
  tempo: number;
  isPlaying?: boolean;
  currentStep?: number; // For playback position highlight
  onPlayPattern?: (notes: ScheduledNote[]) => void; // Playback callback
}

export function DrumSequencer({
  pattern,
  onPatternChange,
  tempo,
  isPlaying: _isPlaying = false,
  currentStep,
  onPlayPattern,
}: DrumSequencerProps) {
  // isPlaying is available for future use (e.g., disabling controls during playback)
  void _isPlaying;
  const kit = getDrumKit(pattern.kitId) || getAllDrumKits()[0];
  const totalSteps = pattern.stepsPerBar * pattern.bars;

  // State for velocity adjustment via dragging
  const [isDragging, setIsDragging] = useState(false);
  const [dragSoundId, setDragSoundId] = useState<string | null>(null);
  const [dragStepIndex, setDragStepIndex] = useState<number | null>(null);
  const [dragStartY, setDragStartY] = useState<number>(0);
  const [dragStartVelocity, setDragStartVelocity] = useState<number>(0);

  const handleCellClick = useCallback(
    (soundId: string, stepIndex: number) => {
      const newPattern = togglePatternStep(pattern, soundId, stepIndex);
      onPatternChange(newPattern);
    },
    [pattern, onPatternChange]
  );

  const handleVelocityChange = useCallback(
    (soundId: string, stepIndex: number, velocity: number) => {
      const newGrid = { ...pattern.grid };
      const soundSteps = { ...(newGrid[soundId] || {}) };
      soundSteps[stepIndex] = Math.max(1, Math.min(127, velocity));
      newGrid[soundId] = soundSteps;
      onPatternChange({ ...pattern, grid: newGrid });
    },
    [pattern, onPatternChange]
  );

  const handleKitChange = useCallback(
    (kitId: string) => {
      onPatternChange({ ...pattern, kitId });
    },
    [pattern, onPatternChange]
  );

  const handleStepsChange = useCallback(
    (stepsPerBar: StepsPerBar) => {
      onPatternChange({ ...pattern, stepsPerBar });
    },
    [pattern, onPatternChange]
  );

  const handleLoopToggle = useCallback(() => {
    onPatternChange({ ...pattern, loop: pattern.loop === false ? true : false });
  }, [pattern, onPatternChange]);

  const handleLoopCountChange = useCallback(
    (count: number) => {
      const clamped = Math.max(1, Math.min(99, count));
      onPatternChange({ ...pattern, loopCount: clamped });
    },
    [pattern, onPatternChange]
  );

  // Generate scheduled notes for playback
  const handlePlayRequest = useCallback(() => {
    if (!onPlayPattern || !kit) return;
    const repeatCount = pattern.loop !== false ? (pattern.loopCount ?? 8) : 1;
    const notes = drumPatternToScheduledNotes(pattern, kit, 0, tempo, repeatCount);
    onPlayPattern(notes);
  }, [pattern, kit, tempo, onPlayPattern]);

  // Mouse handlers for velocity dragging
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, soundId: string, stepIndex: number) => {
      const velocity = pattern.grid[soundId]?.[stepIndex] || 0;
      if (velocity > 0) {
        // Only start drag on active cells
        e.preventDefault();
        setIsDragging(true);
        setDragSoundId(soundId);
        setDragStepIndex(stepIndex);
        setDragStartY(e.clientY);
        setDragStartVelocity(velocity);
      }
    },
    [pattern.grid]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging || dragSoundId === null || dragStepIndex === null) return;

      // Vertical drag: up increases velocity, down decreases
      const deltaY = dragStartY - e.clientY;
      const velocityDelta = Math.round(deltaY * 1.5); // Adjust sensitivity
      const newVelocity = Math.max(1, Math.min(127, dragStartVelocity + velocityDelta));

      handleVelocityChange(dragSoundId, dragStepIndex, newVelocity);
    },
    [isDragging, dragSoundId, dragStepIndex, dragStartY, dragStartVelocity, handleVelocityChange]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragSoundId(null);
    setDragStepIndex(null);
  }, []);

  // Generate step indices with bar grouping
  const stepIndices = useMemo(() => {
    return Array.from({ length: totalSteps }, (_, i) => i);
  }, [totalSteps]);

  return (
    <div
      className="drum-sequencer"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="drum-sequencer-controls">
        <KitSelector currentKitId={pattern.kitId} onKitChange={handleKitChange} />
        <select
          value={pattern.stepsPerBar}
          onChange={(e) => handleStepsChange(parseInt(e.target.value) as StepsPerBar)}
          className="steps-selector"
        >
          <option value={8}>8 steps</option>
          <option value={16}>16 steps</option>
          <option value={32}>32 steps</option>
        </select>
        <span className="pattern-info">{pattern.bars} bar(s)</span>
        {onPlayPattern && (
          <button className="play-pattern-btn" onClick={handlePlayRequest}>
            Play Pattern
          </button>
        )}
        <button
          className={`loop-btn ${pattern.loop !== false ? 'active' : ''}`}
          onClick={handleLoopToggle}
          title={pattern.loop !== false ? 'Loop enabled' : 'Loop disabled'}
        >
          Loop
        </button>
        {pattern.loop !== false && (
          <input
            type="number"
            className="loop-count-input"
            value={pattern.loopCount ?? 8}
            min={1}
            max={99}
            onChange={(e) => handleLoopCountChange(parseInt(e.target.value) || 1)}
            title="Number of repeats"
          />
        )}
      </div>

      <div
        className="drum-grid"
        style={{ '--total-steps': totalSteps } as React.CSSProperties}
      >
        {/* Step numbers header */}
        <div className="grid-header">
          <div className="sound-label-header"></div>
          {stepIndices.map((step) => (
            <div
              key={step}
              className={`step-number ${step % pattern.stepsPerBar === 0 ? 'bar-start' : ''} ${step === currentStep ? 'current' : ''}`}
            >
              {step % 4 === 0 ? step + 1 : ''}
            </div>
          ))}
        </div>

        {/* Sound rows */}
        {kit.sounds.map((sound) => (
          <div key={sound.id} className="drum-row">
            <div className="sound-label" title={sound.name}>
              {sound.shortLabel}
            </div>
            {stepIndices.map((step) => {
              const velocity = pattern.grid[sound.id]?.[step] || 0;
              const isActive = velocity > 0;
              const isCurrent = step === currentStep;
              const isBarStart = step % pattern.stepsPerBar === 0;
              const isBeatStart = step % 4 === 0;

              return (
                <div
                  key={step}
                  className={`drum-cell ${isActive ? 'active' : ''} ${isCurrent ? 'current' : ''} ${isBarStart ? 'bar-start' : ''} ${isBeatStart ? 'beat-start' : ''}`}
                  style={
                    isActive
                      ? { '--velocity-opacity': 0.3 + (velocity / 127) * 0.7 } as React.CSSProperties
                      : undefined
                  }
                  onClick={() => handleCellClick(sound.id, step)}
                  onMouseDown={(e) => handleMouseDown(e, sound.id, step)}
                  title={isActive ? `Velocity: ${velocity}` : 'Click to add hit'}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
