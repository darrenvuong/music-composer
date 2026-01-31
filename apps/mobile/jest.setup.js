// Mock AsyncStorage (used by music-engine for persistence)
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock workspace packages that import React Native directly
jest.mock('music-renderer', () => ({
  SheetMusicView: () => null,
  loadFonts: jest.fn().mockResolvedValue(true),
  areFontsLoaded: jest.fn().mockReturnValue(true),
}));

jest.mock('ui', () => ({
  Button: () => null,
}));

jest.mock('audio-bridge', () => ({
  initializeAudio: jest.fn().mockResolvedValue(undefined),
  playNote: jest.fn(),
  stopNote: jest.fn(),
  scheduleNotes: jest.fn(),
  stopAllNotes: jest.fn(),
  setInstrument: jest.fn(),
}));
