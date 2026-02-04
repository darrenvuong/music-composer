/**
 * Sound Effect Registry - Metadata for all available sound effects.
 *
 * Sound effects use General MIDI soundfont instruments for playback.
 * Each effect maps to a GM instrument name that produces the desired sound
 * when triggered with a MIDI note.
 */

/**
 * Categories for organizing sound effects.
 */
export type SoundEffectCategory = 'cinematic' | 'nature' | 'urban';

/**
 * Complete definition of a sound effect.
 */
export interface SoundEffectDefinition {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Category for browsing */
  category: SoundEffectCategory;
  /** Tags for search/filtering */
  tags: string[];
  /** GM soundfont instrument name */
  soundfontId: string;
  /** MIDI note to trigger (default: 60 / middle C) */
  triggerNote: number;
  /** Whether this effect is designed to loop */
  loop: boolean;
  /** Duration in seconds (approximate, for UI display) */
  duration: number;
  /** Description for tooltips/previews */
  description?: string;
}

/**
 * All available sound effect categories.
 */
export const SOUND_EFFECT_CATEGORIES: SoundEffectCategory[] = [
  'cinematic',
  'nature',
  'urban',
];

/**
 * Registry of all available sound effects.
 * Each maps to a GM soundfont instrument loaded via smplr.
 */
export const SOUND_EFFECTS: Record<string, SoundEffectDefinition> = {
  // Cinematic/Film
  helicopter: {
    id: 'helicopter',
    name: 'Helicopter',
    category: 'cinematic',
    tags: ['vehicle', 'air', 'dramatic'],
    soundfontId: 'helicopter',
    triggerNote: 60,
    loop: true,
    duration: 10,
    description: 'Helicopter rotor sound',
  },
  explosion: {
    id: 'explosion',
    name: 'Explosion',
    category: 'cinematic',
    tags: ['impact', 'dramatic', 'loud'],
    soundfontId: 'gunshot',
    triggerNote: 60,
    loop: false,
    duration: 3,
    description: 'Explosive impact sound',
  },
  'orchestra-hit': {
    id: 'orchestra-hit',
    name: 'Orchestra Hit',
    category: 'cinematic',
    tags: ['impact', 'dramatic', 'orchestral'],
    soundfontId: 'orchestra_hit',
    triggerNote: 60,
    loop: false,
    duration: 2,
    description: 'Full orchestra stab',
  },

  // Nature/Ambient
  rain: {
    id: 'rain',
    name: 'Rain',
    category: 'nature',
    tags: ['weather', 'ambient', 'water'],
    soundfontId: 'fx_1_rain',
    triggerNote: 60,
    loop: true,
    duration: 30,
    description: 'Rain ambience pad',
  },
  thunder: {
    id: 'thunder',
    name: 'Thunder Drum',
    category: 'nature',
    tags: ['weather', 'storm', 'dramatic'],
    soundfontId: 'taiko_drum',
    triggerNote: 48,
    loop: false,
    duration: 4,
    description: 'Deep taiko thunder hit',
  },
  wind: {
    id: 'wind',
    name: 'Wind',
    category: 'nature',
    tags: ['weather', 'ambient', 'air'],
    soundfontId: 'fx_4_atmosphere',
    triggerNote: 60,
    loop: true,
    duration: 15,
    description: 'Atmospheric wind pad',
  },
  birds: {
    id: 'birds',
    name: 'Bird Tweet',
    category: 'nature',
    tags: ['animals', 'ambient', 'morning'],
    soundfontId: 'bird_tweet',
    triggerNote: 72,
    loop: true,
    duration: 20,
    description: 'Bird tweet sound',
  },
  'ocean-waves': {
    id: 'ocean-waves',
    name: 'Ocean / Seashore',
    category: 'nature',
    tags: ['water', 'ambient', 'beach'],
    soundfontId: 'seashore',
    triggerNote: 60,
    loop: true,
    duration: 25,
    description: 'Ocean waves and seashore ambience',
  },

  // Urban/Modern
  applause: {
    id: 'applause',
    name: 'Applause',
    category: 'urban',
    tags: ['people', 'crowd', 'celebration'],
    soundfontId: 'applause',
    triggerNote: 60,
    loop: true,
    duration: 15,
    description: 'Crowd applause',
  },
  telephone: {
    id: 'telephone',
    name: 'Telephone Ring',
    category: 'urban',
    tags: ['phone', 'ring', 'alert'],
    soundfontId: 'telephone_ring',
    triggerNote: 72,
    loop: false,
    duration: 3,
    description: 'Telephone ringing',
  },
  'reverse-cymbal': {
    id: 'reverse-cymbal',
    name: 'Reverse Cymbal',
    category: 'cinematic',
    tags: ['transition', 'buildup', 'dramatic'],
    soundfontId: 'reverse_cymbal',
    triggerNote: 60,
    loop: false,
    duration: 4,
    description: 'Reverse cymbal swell for transitions',
  },
};

/**
 * Get a sound effect definition by ID.
 */
export function getSoundEffect(id: string): SoundEffectDefinition | undefined {
  return SOUND_EFFECTS[id];
}

/**
 * Get all sound effects in a category.
 */
export function getSoundEffectsByCategory(category: SoundEffectCategory): SoundEffectDefinition[] {
  return Object.values(SOUND_EFFECTS).filter(effect => effect.category === category);
}

/**
 * Get all available sound effects.
 */
export function getAllSoundEffects(): SoundEffectDefinition[] {
  return Object.values(SOUND_EFFECTS);
}

/**
 * Search sound effects by name or tags.
 */
export function searchSoundEffects(query: string): SoundEffectDefinition[] {
  const lowerQuery = query.toLowerCase();
  return Object.values(SOUND_EFFECTS).filter(effect =>
    effect.name.toLowerCase().includes(lowerQuery) ||
    effect.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
  );
}
