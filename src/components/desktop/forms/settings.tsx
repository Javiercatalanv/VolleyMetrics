import Constants from 'expo-constants';
import { Download, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useClubFile } from '@/hooks/use-club-file';
import { useTranslation } from '@/i18n';
import { useSettingsStore, type LanguagePreference, type ThemePreference } from '@/store/useSettingsStore';

import { Segmented, Title } from '../ui';
import { ActionRow, FormDialog, Labeled, useClose } from './parts';

/** Language, theme and the club's data. Each change applies at once; the button only closes. */
export function DesktopSettings() {
  const { t } = useTranslation();
  const close = useClose();
  const { language, setLanguage, theme, setTheme } = useSettingsStore();
  // Said here, not in a toast: a toast would come up behind the dialog.
  const [message, setMessage] = useState<{ text: string; failed?: boolean }>();
  const { exporting, importing, handleExport, handleImport } = useClubFile((text, failed) => setMessage({ text, failed }));
  const busy = exporting || importing;
  const run = (task: () => Promise<void>) => () => {
    setMessage(undefined);
    void task();
  };

  return (
    <FormDialog
      onSave={close}
      saveLabel={t('common.done')}
      noCancel
      error={message?.failed ? message.text : undefined}
      note={message?.text ?? `VolleyMetrics ${Constants.expoConfig?.version ?? ''}`}>
      <Labeled label={t('settings.language')}>
        <Segmented<LanguagePreference>
          stretch
          label={t('settings.language')}
          value={language}
          onChange={setLanguage}
          options={(['system', 'es', 'en'] as const).map((value) => ({ value, label: t(`settings.language.${value}`) }))}
        />
      </Labeled>
      <Labeled label={t('settings.appearance')}>
        <Segmented<ThemePreference>
          stretch
          label={t('settings.appearance')}
          value={theme}
          onChange={setTheme}
          options={(['system', 'light', 'dark'] as const).map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
        />
      </Labeled>
      <View style={styles.data}>
        <Title>{t('settings.data')}</Title>
        <ActionRow
          label={t('settings.export')}
          hint={t('desktop.settings.exportHint')}
          icon={Download}
          busy={exporting}
          disabled={busy}
          onPress={run(handleExport)}
        />
        <ActionRow
          label={t('settings.import')}
          hint={t('desktop.settings.importHint')}
          icon={Upload}
          busy={importing}
          disabled={busy}
          onPress={run(handleImport)}
        />
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  data: { gap: 10, marginTop: 6 },
});
