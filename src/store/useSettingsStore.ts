import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Language } from '@/i18n/translations';

export type LanguagePreference = Language | 'system';
export type ThemePreference = 'light' | 'dark' | 'system';

interface SettingsState {
  language: LanguagePreference;
  theme: ThemePreference;
  /** False until AsyncStorage has been read, so we can hold the splash screen. */
  hydrated: boolean;
  setLanguage: (language: LanguagePreference) => void;
  setTheme: (theme: ThemePreference) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'system',
      theme: 'system',
      hydrated: false,
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'letuny.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ language, theme }) => ({ language, theme }),
      // Runs after the store exists, so the closure reference is safe.
      onRehydrateStorage: () => () => useSettingsStore.setState({ hydrated: true }),
    },
  ),
);
