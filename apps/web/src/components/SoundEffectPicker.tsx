import { useState, useCallback, useEffect, useRef } from 'react';
import {
  getAllSoundEffects,
  getSoundEffectsByCategory,
  searchSoundEffects,
  SOUND_EFFECT_CATEGORIES,
} from 'music-engine';
import type { SoundEffectDefinition, SoundEffectCategory } from 'music-engine';
import { soundEffectLoader, initAudio, isAudioInitialized } from 'audio-bridge';
import { usePreviewPlayback } from '../hooks/usePreviewPlayback';
import './SoundEffectPicker.css';

interface SoundEffectPickerProps {
  onSelect: (effectId: string) => void;
}

/**
 * Browser for sound effects with category filtering and preview.
 * Uses GM soundfont instruments for playback (no separate audio files needed).
 */
export function SoundEffectPicker({ onSelect }: SoundEffectPickerProps) {
  const [selectedCategory, setSelectedCategory] = useState<SoundEffectCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Track which specific effect is loading/playing (by ID) for per-item UI
  const [activeEffectId, setActiveEffectId] = useState<string | null>(null);
  const { isLoading, isPlaying, startPreview, stopPreview } = usePreviewPlayback();

  // Keep a ref to the active effect ID so the cleanup effect can read the
  // latest value without re-subscribing.
  const activeEffectIdRef = useRef(activeEffectId);
  activeEffectIdRef.current = activeEffectId;

  // Get effects based on filter
  const effects = searchQuery
    ? searchSoundEffects(searchQuery)
    : selectedCategory === 'all'
      ? getAllSoundEffects()
      : getSoundEffectsByCategory(selectedCategory);

  // Cleanup sound effect loader on unmount
  useEffect(() => {
    return () => {
      soundEffectLoader.stopPreview();
    };
  }, []);

  const handlePreview = useCallback(async (effect: SoundEffectDefinition, e: React.MouseEvent) => {
    e.stopPropagation();

    // If this effect is already loading, ignore
    if (isLoading && activeEffectIdRef.current === effect.id) return;

    // Stop previous preview
    stopPreview(() => soundEffectLoader.stopPreview());

    setActiveEffectId(effect.id);

    await startPreview(
      async () => {
        // Ensure audio system is initialized (sets up AudioContext)
        if (!isAudioInitialized()) {
          await initAudio();
        }
        // Load the GM soundfont instrument for this effect
        await soundEffectLoader.load(effect.id, effect.soundfontId, effect.triggerNote);
      },
      () => {
        // Play preview
        soundEffectLoader.playPreview(effect.id, { volume: 0.7 });
      },
      // Stop after duration (max 5 seconds for previews)
      Math.min(effect.duration, 5) * 1000,
    );
  }, [isLoading, startPreview, stopPreview]);

  const handleSelect = useCallback((effect: SoundEffectDefinition) => {
    onSelect(effect.id);
  }, [onSelect]);

  const formatDuration = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="sound-effect-picker">
      {/* Search */}
      <div className="effect-search">
        <input
          type="text"
          placeholder="Search by name or tag..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category filters */}
      <div className="effect-categories">
        <button
          className={selectedCategory === 'all' ? 'active' : ''}
          onClick={() => setSelectedCategory('all')}
        >
          All
        </button>
        {SOUND_EFFECT_CATEGORIES.map(category => (
          <button
            key={category}
            className={selectedCategory === category ? 'active' : ''}
            onClick={() => setSelectedCategory(category)}
          >
            {category.charAt(0).toUpperCase() + category.slice(1)}
          </button>
        ))}
      </div>

      {/* Effect list */}
      <div className="effect-list">
        {effects.map(effect => {
          const isThisLoading = isLoading && activeEffectId === effect.id;
          const isThisPlaying = isPlaying && activeEffectId === effect.id;
          return (
            <div key={effect.id} className="effect-item-container">
              <button
                className="effect-item"
                onClick={() => handleSelect(effect)}
                title={effect.description}
              >
                <div className="effect-info">
                  <span className="effect-name">{effect.name}</span>
                  <span className="effect-meta">
                    {effect.loop && <span className="loop-indicator" title="Loops">&#8635;</span>}
                    <span className="effect-duration">{formatDuration(effect.duration)}</span>
                  </span>
                </div>
                <div className="effect-tags">
                  {effect.tags.slice(0, 3).map(tag => (
                    <span key={tag} className="effect-tag">{tag}</span>
                  ))}
                </div>
              </button>
              <button
                className="effect-preview-btn"
                onClick={(e) => handlePreview(effect, e)}
                disabled={isThisLoading}
                title={isThisPlaying ? 'Playing...' : 'Preview'}
              >
                {isThisLoading ? (
                  <span className="preview-loading">...</span>
                ) : isThisPlaying ? (
                  <span className="preview-playing">||</span>
                ) : (
                  <span className="preview-icon">&#9654;</span>
                )}
              </button>
            </div>
          );
        })}
        {effects.length === 0 && (
          <div className="effect-empty">
            {searchQuery ? 'No effects match your search' : 'No effects in this category'}
          </div>
        )}
      </div>
    </div>
  );
}
