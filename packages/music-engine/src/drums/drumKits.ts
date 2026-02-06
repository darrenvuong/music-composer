import type { DrumKit } from 'types';

// GM Drum Map reference notes
// Kick: 35-36, Snare: 38-40, Hi-Hat: 42/44/46, Toms: 41/43/45/47/48/50
// Crash: 49/57, Ride: 51/59, Clap: 39

export const ACOUSTIC_KIT: DrumKit = {
  id: 'acoustic',
  name: 'Acoustic Kit',
  category: 'acoustic',
  sounds: [
    { id: 'kick', name: 'Kick', midiNote: 36, shortLabel: 'K' },
    { id: 'snare', name: 'Snare', midiNote: 38, shortLabel: 'S' },
    { id: 'hihat-closed', name: 'Hi-Hat Closed', midiNote: 42, shortLabel: 'HH' },
    { id: 'hihat-open', name: 'Hi-Hat Open', midiNote: 46, shortLabel: 'OH' },
    { id: 'tom-high', name: 'High Tom', midiNote: 50, shortLabel: 'HT' },
    { id: 'tom-mid', name: 'Mid Tom', midiNote: 47, shortLabel: 'MT' },
    { id: 'tom-low', name: 'Low Tom', midiNote: 45, shortLabel: 'LT' },
    { id: 'crash', name: 'Crash', midiNote: 49, shortLabel: 'CR' },
    { id: 'ride', name: 'Ride', midiNote: 51, shortLabel: 'RD' },
  ],
};

export const ELECTRONIC_KIT: DrumKit = {
  id: 'electronic',
  name: 'Electronic 808',
  category: 'electronic',
  sounds: [
    { id: 'kick', name: '808 Kick', midiNote: 36, shortLabel: 'K' },
    { id: 'snare', name: '808 Snare', midiNote: 38, shortLabel: 'S' },
    { id: 'clap', name: 'Clap', midiNote: 39, shortLabel: 'CP' },
    { id: 'hihat-closed', name: 'Closed Hat', midiNote: 42, shortLabel: 'CH' },
    { id: 'hihat-open', name: 'Open Hat', midiNote: 46, shortLabel: 'OH' },
    { id: 'cowbell', name: 'Cowbell', midiNote: 56, shortLabel: 'CB' },
    { id: 'rim', name: 'Rim Shot', midiNote: 37, shortLabel: 'RM' },
    { id: 'tom', name: '808 Tom', midiNote: 45, shortLabel: 'TM' },
  ],
};

const DRUM_KITS: Record<string, DrumKit> = {
  acoustic: ACOUSTIC_KIT,
  electronic: ELECTRONIC_KIT,
};

export function getDrumKit(id: string): DrumKit | undefined {
  return DRUM_KITS[id];
}

export function getAllDrumKits(): DrumKit[] {
  return Object.values(DRUM_KITS);
}
