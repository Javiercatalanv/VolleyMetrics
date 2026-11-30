import Constants from 'expo-constants';
import { Download, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field, SegmentedControl } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { Alert } from '@/lib/alert';
import { exportBackup, pickClubFile } from '@/lib/backup';
import { BackupError, addedNothing, mergeClub, parseBackup } from '@/lib/transfer';
import {
  useSettingsStore,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/useSettingsStore';
import { loadRallyLogs } from '@/store/rally-logs';
import { useTeamStore } from '@/store/useTeamStore';

export default function SettingsScreen() {
  const toast = useToast();
  const { t } = useTranslation();

  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);

  const players = useTeamStore((s) => s.players);
  const matches = useTeamStore((s) => s.matches);
  const videos = useTeamStore((s) => s.videos);
  const categories = useTeamStore((s) => s.categories);
  const assessments = useTeamStore((s) => s.assessments);

  const importClub = useTeamStore((s) => s.importClub);

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleExport = async () => {
    if (players.length === 0 && matches.length === 0 && videos.length === 0) {
      toast({ message: t('settings.exportEmpty') });
      return;
    }
    setExporting(true);
    try {
      const rallyLogs = await loadRallyLogs(matches.map((m) => m.id));
      const shared = await exportBackup({ categories, players, matches, videos, assessments, rallyLogs });
      if (!shared) toast({ message: t('settings.exportError') });
    } catch {
      toast({ message: t('settings.exportError') });
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const text = await pickClubFile();
      if (text === null) return;
      const incoming = parseBackup(text, () => ({
        id: `import-${Date.now().toString(36)}`,
        name: t('categories.starter'),
        createdAt: new Date().toISOString(),
      }));
      // Preview against what's here now, so the confirmation says what will really be added.
      const { added } = mergeClub({ categories, players, matches, videos, assessments }, incoming);
      if (addedNothing(added)) {
        toast({ message: t('settings.importNothing') });
        return;
      }
      const lines: [TranslationKey, number][] = [
        ['settings.importTeams', added.categories],
        ['settings.importPlayers', added.players],
        ['settings.importMatches', added.matches],
        ['settings.importVideos', added.videos],
        ['settings.importAssessments', added.assessments],
      ];
      Alert.alert(
        t('settings.importConfirm'),
        lines
          .filter(([, count]) => count > 0)
          .map(([key, count]) => t(key, { count }))
          .join('\n'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('settings.importAction'),
            onPress: () => {
              importClub(incoming);
              toast({ message: t('settings.imported') });
            },
          },
        ],
      );
    } catch (error) {
      const reason = error instanceof BackupError ? error.reason : null;
      toast({
        message:
          reason === 'newer'
            ? t('settings.importNewer')
            : reason === 'invalid'
              ? t('settings.importInvalid')
              : t('settings.importError'),
      });
    } finally {
      setImporting(false);
    }
  };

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
