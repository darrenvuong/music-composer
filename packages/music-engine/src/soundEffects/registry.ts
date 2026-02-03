/**
 * Sound Effect Registry - Metadata for all available sound effects.
 *
 * Sound effects are non-musical audio (helicopters, rain, etc.) that can
 * be added to compositions as one-shot events or looping ambient layers.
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
  /** URL to audio file (relative to public directory) */
  url: string;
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
 * URLs point to /public/sounds/ which will be served by dev server.
 * For production, these will be migrated to CDN.
 */
export const SOUND_EFFECTS: Record<string, SoundEffectDefinition> = {
  // Cinematic/Film
  helicopter: {
    id: 'helicopter',
    name: 'Helicopter',
    category: 'cinematic',
    tags: ['vehicle', 'air', 'dramatic'],
    url: '/sounds/cinematic/helicopter.mp3',
    loop: true,
    duration: 10,
    description: 'Helicopter rotor sound, loops seamlessly',
  },
  explosion: {
    id: 'explosion',
    name: 'Explosion',
    category: 'cinematic',
    tags: ['impact', 'dramatic', 'loud'],
    url: '/sounds/cinematic/explosion.mp3',
    loop: false,
    duration: 3,
    description: 'Cinematic explosion impact',
  },
  'car-pass': {
    id: 'car-pass',
    name: 'Car Pass By',
    category: 'cinematic',
    tags: ['vehicle', 'traffic', 'movement'],
    url: '/sounds/cinematic/car-pass.mp3',
    loop: false,
    duration: 5,
    description: 'Car passing by from left to right',
  },

  // Nature/Ambient
  rain: {
    id: 'rain',
    name: 'Rain',
    category: 'nature',
    tags: ['weather', 'ambient', 'water'],
    url: '/sounds/nature/rain.mp3',
    loop: true,
    duration: 30,
    description: 'Gentle rain ambience, loops seamlessly',
  },
  thunder: {
    id: 'thunder',
    name: 'Thunder',
    category: 'nature',
    tags: ['weather', 'storm', 'dramatic'],
    url: '/sounds/nature/thunder.mp3',
    loop: false,
    duration: 4,
    description: 'Rolling thunder clap',
  },
  wind: {
    id: 'wind',
    name: 'Wind',
    category: 'nature',
    tags: ['weather', 'ambient', 'air'],
    url: '/sounds/nature/wind.mp3',
    loop: true,
    duration: 15,
    description: 'Gentle wind ambience, loops seamlessly',
  },
  birds: {
    id: 'birds',
    name: 'Birds Singing',
    category: 'nature',
    tags: ['animals', 'ambient', 'morning'],
    url: '/sounds/nature/birds.mp3',
    loop: true,
    duration: 20,
    description: 'Forest birds singing, loops seamlessly',
  },
  'ocean-waves': {
    id: 'ocean-waves',
    name: 'Ocean Waves',
    category: 'nature',
    tags: ['water', 'ambient', 'beach'],
    url: '/sounds/nature/ocean-waves.mp3',
    loop: true,
    duration: 25,
    description: 'Gentle ocean waves, loops seamlessly',
  },

  // Urban/Modern
  traffic: {
    id: 'traffic',
    name: 'City Traffic',
    category: 'urban',
    tags: ['city', 'ambient', 'vehicles'],
    url: '/sounds/urban/traffic.mp3',
    loop: true,
    duration: 20,
    description: 'Busy city traffic ambience, loops seamlessly',
  },
  'crowd-noise': {
    id: 'crowd-noise',
    name: 'Crowd Noise',
    category: 'urban',
    tags: ['people', 'ambient', 'chatter'],
    url: '/sounds/urban/crowd-noise.mp3',
    loop: true,
    duration: 15,
    description: 'Crowd murmur and chatter, loops seamlessly',
  },
  sirens: {
    id: 'sirens',
    name: 'Sirens',
    category: 'urban',
    tags: ['emergency', 'city', 'dramatic'],
    url: '/sounds/urban/sirens.mp3',
    loop: false,
    duration: 8,
    description: 'Police/ambulance siren passing',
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
