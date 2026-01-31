import type { StateStorage } from 'zustand/middleware';

/**
 * Web storage adapter for Zustand persist middleware.
 * Uses localStorage directly (no react-native dependencies).
 */
export const storage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    return localStorage.getItem(name);
  },

  setItem: async (name: string, value: string): Promise<void> => {
    localStorage.setItem(name, value);
  },

  removeItem: async (name: string): Promise<void> => {
    localStorage.removeItem(name);
  },
};
