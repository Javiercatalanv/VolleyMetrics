import { getLocales } from 'expo-localization';
import { useCallback, useMemo } from 'react';

import { useSettingsStore } from '@/store/useSettingsStore';

import { translations, type Language, type TranslationKey } from './translations';

const SUPPORTED: Language[] = ['es', 'en'];

/** Device language, falling back to Spanish for this team's default audience. */
export const deviceLanguage = (): Language => {
  const tag = getLocales()[0]?.languageCode?.toLowerCase();
  return SUPPORTED.find((l) => l === tag) ?? 'es';
};

export type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

const interpolate = (template: string, params?: Record<string, string | number>) =>
  params
    ? template.replace(/\{(\w+)\}/g, (match, name) =>
        name in params ? String(params[name]) : match,
      )
    : template;

export function useLanguage(): Language {
  const preference = useSettingsStore((s) => s.language);
  return preference === 'system' ? deviceLanguage() : preference;
}

export function useTranslation() {
  const language = useLanguage();
  const dict = translations[language];

  const t = useCallback<Translate>(
    (key, params) => interpolate(dict[key] ?? key, params),
    [dict],
  );

  const locale = language === 'es' ? 'es-CL' : 'en-US';

  const formatDate = useCallback(
    (iso: string, style: 'short' | 'long' = 'short') => {
      const date = new Date(`${iso}T00:00:00`);
      if (Number.isNaN(date.getTime())) return iso;
      return date.toLocaleDateString(
        locale,
        style === 'long'
          ? { day: 'numeric', month: 'long', year: 'numeric' }
          : { day: '2-digit', month: 'short', year: 'numeric' },
      );
    },
    [locale],
  );

  return useMemo(() => ({ t, language, locale, formatDate }), [t, language, locale, formatDate]);
}
