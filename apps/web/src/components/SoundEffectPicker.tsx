import { useState, useCallback, useRef, useEffect } from 'react';
import {
  getAllSoundEffects,
  getSoundEffectsByCategory,
  searchSoundEffects,
  SOUND_EFFECT_CATEGORIES,
} from 'music-engine';
import type { SoundEffectDefinition, SoundEffectCategory } from 'music-engine';
import { soundEffectLoader, initAudio, isAudioInitialized } from 'audio-bridge';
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
  const [loadingEffect, setLoadingEffect] = useState<string | null>(null);
  const [playingEffect, setPlayingEffect] = useState<string | null>(null);
  const playTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Get effects based on filter
  const effects = searchQuery
    ? searchSoundEffects(searchQuery)
    : selectedCategory === 'all'
      ? getAllSoundEffects()
      : getSoundEffectsByCategory(selectedCategory);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playTimeoutRef.current) {
        clearTimeout(playTimeoutRef.current);
      }
      soundEffectLoader.stopPreview();
    };
  }, []);

  const handlePreview = useCallback(async (effect: SoundEffectDefinition, e: React.MouseEvent) => {
    e.stopPropagation();

    if (loadingEffect === effect.id) return;

    // Stop previous preview
    soundEffectLoader.stopPreview();
    if (playTimeoutRef.current) {
      clearTimeout(playTimeoutRef.current);
    }

    setLoadingEffect(effect.id);

    try {
      // Ensure audio system is initialized (sets up AudioContext)
      if (!isAudioInitialized()) {
        await initAudio();
      }

      // Load the GM soundfont instrument for this effect
      await soundEffectLoader.load(effect.id, effect.soundfontId, effect.triggerNote);

      setLoadingEffect(null);
      setPlayingEffect(effect.id);

      // Play preview
      soundEffectLoader.playPreview(effect.id, { volume: 0.7 });

      // Stop after duration (max 5 seconds for previews)
      const previewDuration = Math.min(effect.duration, 5) * 1000;
      playTimeoutRef.current = setTimeout(() => {
        setPlayingEffect(null);
        soundEffectLoader.stopPreview();
      }, previewDuration);

    } catch (error) {
      console.error(`[SoundEffectPicker] Failed to preview ${effect.id}:`, error);
      setLoadingEffect(null);
      setPlayingEffect(null);
    }
  }, [loadingEffect]);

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
        {effects.map(effect => (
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
              disabled={loadingEffect === effect.id}
              title={playingEffect === effect.id ? 'Playing...' : 'Preview'}
            >
              {loadingEffect === effect.id ? (
                <span className="preview-loading">...</span>
              ) : playingEffect === effect.id ? (
                <span className="preview-playing">||</span>
              ) : (
                <span className="preview-icon">&#9654;</span>
              )}
            </button>
          </div>
        ))}
        {effects.length === 0 && (
          <div className="effect-empty">
            {searchQuery ? 'No effects match your search' : 'No effects in this category'}
          </div>
        )}
      </div>
    </div>
  );
}
