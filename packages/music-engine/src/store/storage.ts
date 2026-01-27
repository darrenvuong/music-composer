import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

/**
 * Cross-platform storage adapter for Zustand persist middleware.
 * Uses AsyncStorage on mobile, localStorage on web.
 */
export const storage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      // Web: use localStorage (synchronous, but we return Promise for consistency)
      return localStorage.getItem(name);
    }
    // Mobile: use AsyncStorage
    return AsyncStorage.getItem(name);
  },

  setItem: async (name: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      localStorage.setItem(name, value);
      return;
    }
    await AsyncStorage.setItem(name, value);
  },

  removeItem: async (name: string): Promise<void> => {
    if (Platform.OS === 'web') {
      localStorage.removeItem(name);
      return;
    }
    await AsyncStorage.removeItem(name);
  },
};
