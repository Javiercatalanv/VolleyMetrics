import Constants from 'expo-constants';
import { Download, Upload } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DesktopSettings } from '@/components/desktop/forms/settings';
import { Button } from '@/components/ui/button';
import { Field, SegmentedControl } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { useDesktop } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useClubFile } from '@/hooks/use-club-file';
import { useTranslation } from '@/i18n';
import {
  useSettingsStore,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/useSettingsStore';

export default function SettingsScreen() {
  return useDesktop() ? <DesktopSettings /> : <PhoneSettings />;
}

function PhoneSettings() {
  const toast = useToast();
  const { t } = useTranslation();

  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);

  const { exporting, importing, handleExport, handleImport } = useClubFile((message) => toast({ message }));

  return (
    <Screen edges={{ top: false, bottom: true }}>
      <View style={styles.section}>
        <SectionHeader title={t('settings.appearance')} />
        <Card tone="flat" style={styles.card}>
          <Field label={t('settings.language')}>
            <SegmentedControl<LanguagePreference>
              accessibilityLabel={t('settings.language')}
              value={language}
              onChange={setLanguage}
              options={[
                { value: 'system', label: t('settings.language.system') },
                { value: 'es', label: t('settings.language.es') },
                { value: 'en', label: t('settings.language.en') },
              ]}
            />
          </Field>

          <Field label={t('settings.appearance')}>
            <SegmentedControl<ThemePreference>
              accessibilityLabel={t('settings.appearance')}
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'system', label: t('settings.theme.system') },
                { value: 'light', label: t('settings.theme.light') },
                { value: 'dark', label: t('settings.theme.dark') },
              ]}
            />
          </Field>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('settings.data')} />
        <Card tone="flat" style={styles.card}>
          <View style={styles.action}>
            <Button
              label={t('settings.export')}
              icon={Download}
              variant="secondary"
              fullWidth
              loading={exporting}
              onPress={handleExport}
            />
          </View>

          <View style={styles.action}>
            <Button
              label={t('settings.import')}
              icon={Upload}
              variant="secondary"
              fullWidth
              loading={importing}
              onPress={handleImport}
            />
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('settings.about')} />
        <Card tone="flat" style={styles.aboutRow}>
          <Text variant="body" color="textSecondary">
            {t('settings.version')}
          </Text>
          <Text variant="bodyStrong">{Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: Spacing.lg },
  card: { gap: Spacing.xl },
  action: { gap: Spacing.sm },
  aboutRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
