import { useState, useCallback } from 'react';
import {
  useCompositionStore,
  useEditorStore,
  getInstrument,
} from 'music-engine';
import { InstrumentPicker } from './InstrumentPicker';
import './TrackPanel.css';

interface TrackPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TrackPanel({ isOpen, onClose }: TrackPanelProps) {
  const [showInstrumentPicker, setShowInstrumentPicker] = useState(false);

  // Composition state
  const composition = useCompositionStore(state => state.composition);
  const addTrackWithInstrument = useCompositionStore(state => state.addTrackWithInstrument);
  const removeTrack = useCompositionStore(state => state.removeTrack);
  const setTrackVolume = useCompositionStore(state => state.setTrackVolume);
  const setTrackMuted = useCompositionStore(state => state.setTrackMuted);
  const setTrackSolo = useCompositionStore(state => state.setTrackSolo);

  // Editor state
  const selectedTrackId = useEditorStore(state => state.selectedTrackId);
  const setSelectedTrack = useEditorStore(state => state.setSelectedTrack);

  const handleAddTrack = useCallback((instrumentId: string) => {
    const trackId = addTrackWithInstrument(instrumentId);
    setSelectedTrack(trackId);
    setShowInstrumentPicker(false);
  }, [addTrackWithInstrument, setSelectedTrack]);

  const handleRemoveTrack = useCallback((trackId: string) => {
    if (!composition || composition.tracks.length <= 1) {
      alert('Cannot remove the last track');
      return;
    }
    if (confirm('Remove this track?')) {
      removeTrack(trackId);
      // Select another track if current was removed
      if (selectedTrackId === trackId) {
        const remaining = composition.tracks.filter(t => t.id !== trackId);
        setSelectedTrack(remaining[0]?.id ?? null);
      }
    }
  }, [composition, selectedTrackId, removeTrack, setSelectedTrack]);

  if (!isOpen || !composition) return null;

  return (
    <div className="track-panel">
      <div className="track-panel-header">
        <h3>Tracks</h3>
        <button className="close-btn" onClick={onClose}>x</button>
      </div>

      <div className="track-list">
        {composition.tracks.map((track, index) => {
          const instrument = track.instrumentId ? getInstrument(track.instrumentId) : undefined;
          const isSelected = track.id === selectedTrackId;

          return (
            <div
              key={track.id}
              className={`track-item ${isSelected ? 'selected' : ''}`}
              onClick={() => setSelectedTrack(track.id)}
            >
              <div className="track-info">
                <span className="track-number">{index + 1}</span>
                <span className="track-name">{track.name}</span>
                <span className="track-instrument">
                  {instrument?.nameShort ?? track.instrumentId}
                </span>
              </div>

              <div className="track-controls">
                {/* Volume slider */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={(track.volume ?? 1) * 100}
                  onChange={e => setTrackVolume(track.id, Number(e.target.value) / 100)}
                  onClick={e => e.stopPropagation()}
                  className="volume-slider"
                  title={`Volume: ${Math.round((track.volume ?? 1) * 100)}%`}
                />

                {/* Mute button */}
                <button
                  className={`control-btn ${track.muted ? 'active' : ''}`}
                  onClick={e => {
                    e.stopPropagation();
                    setTrackMuted(track.id, !track.muted);
                  }}
                  title="Mute"
                >
                  M
                </button>

                {/* Solo button */}
                <button
                  className={`control-btn solo ${track.solo ? 'active' : ''}`}
                  onClick={e => {
                    e.stopPropagation();
                    setTrackSolo(track.id, !track.solo);
                  }}
                  title="Solo"
                >
                  S
                </button>

                {/* Remove button */}
                <button
                  className="control-btn remove"
                  onClick={e => {
                    e.stopPropagation();
                    handleRemoveTrack(track.id);
                  }}
                  title="Remove track"
                >
                  x
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        className="add-track-btn"
        onClick={() => setShowInstrumentPicker(true)}
      >
        + Add Track
      </button>

      <InstrumentPicker
        isOpen={showInstrumentPicker}
        onClose={() => setShowInstrumentPicker(false)}
        onSelect={handleAddTrack}
      />
    </div>
  );
}
