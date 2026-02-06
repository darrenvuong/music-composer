import { useState, useCallback, useRef } from 'react';
import {
  useCompositionStore,
  useEditorStore,
  getInstrument,
} from 'music-engine';
import {
  initAudio,
  loadInstrument,
} from 'audio-bridge';
import { InstrumentBrowser } from './InstrumentBrowser';
import { TrackViewToggle } from './TrackViewToggle';
import './TrackPanel.css';

interface TrackPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TrackPanel({ isOpen, onClose }: TrackPanelProps) {
  const [showInstrumentBrowser, setShowInstrumentBrowser] = useState(false);
  const [loadingInstruments, setLoadingInstruments] = useState<Set<string>>(new Set());

  // Ref-based lock to prevent concurrent track additions
  const isAddingTrackRef = useRef(false);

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

  const handleAddTrack = useCallback(async (instrumentId: string) => {
    // Prevent concurrent track additions using ref-based lock
    if (isAddingTrackRef.current) return;
    isAddingTrackRef.current = true;

    // Mark instrument as loading (for UI)
    setLoadingInstruments(prev => new Set(prev).add(instrumentId));

    try {
      // Ensure audio is initialized (sets up AudioContext for instrumentLoader)
      await initAudio();
      // Preload the instrument soundfont before adding track
      await loadInstrument(instrumentId);
    } catch (error) {
      console.error('Failed to load instrument:', error);
      // Continue anyway - will fallback to piano during playback
    } finally {
      // Always remove from loading set
      setLoadingInstruments(prev => {
        const next = new Set(prev);
        next.delete(instrumentId);
        return next;
      });
      isAddingTrackRef.current = false;
    }

    // Add the track (outside try/catch so it happens even if load fails)
    const trackId = addTrackWithInstrument(instrumentId);
    setSelectedTrack(trackId);
    setShowInstrumentBrowser(false);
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

  /**
   * Check if a track's instrument is loading.
   * Uses local loadingInstruments Set as single source of truth.
   */
  const isTrackLoading = useCallback((instrumentId: string | undefined): boolean => {
    if (!instrumentId) return false;
    return loadingInstruments.has(instrumentId);
  }, [loadingInstruments]);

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
          const isLoading = isTrackLoading(track.instrumentId);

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
                  {isLoading && <span className="loading-indicator">Loading...</span>}
                </span>
                <TrackViewToggle
                  trackId={track.id}
                  currentView={track.viewMode}
                  instrumentFamily={instrument?.family}
                />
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
        onClick={() => setShowInstrumentBrowser(true)}
        disabled={loadingInstruments.size > 0}
      >
        {loadingInstruments.size > 0 ? 'Loading...' : '+ Add Track'}
      </button>

      <InstrumentBrowser
        isOpen={showInstrumentBrowser}
        onClose={() => setShowInstrumentBrowser(false)}
        onSelectInstrument={handleAddTrack}
      />
    </div>
  );
}
