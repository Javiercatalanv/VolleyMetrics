import { useColorScheme } from 'react-native';

import { Colors, type Palette } from '@/constants/theme';
import { useSettingsStore } from '@/store/useSettingsStore';

export type Scheme = 'light' | 'dark';

export function useScheme(): Scheme {
  const preference = useSettingsStore((s) => s.theme);
  const system = useColorScheme();
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

/** Semantic palette for the active theme. Never read raw hex inside a component. */
export function useColors(): Palette {
  return Colors[useScheme()];
}
