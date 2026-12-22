import { useState } from 'react';

import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { Alert } from '@/lib/alert';
import { exportBackup, pickClubFile } from '@/lib/backup';
import { BackupError, addedNothing, mergeClub, parseBackup } from '@/lib/transfer';
import { loadRallyLogs } from '@/store/rally-logs';
import { useTeamStore } from '@/store/useTeamStore';

/**
 * Saving everything to a file and adding what another one holds. How it went is
 * told through `notify`: a toast on the phone, a line inside the desktop's dialog.
 */
export function useClubFile(notify: (message: string, failed?: boolean) => void) {
  const { t } = useTranslation();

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
      notify(t('settings.exportEmpty'));
      return;
    }
    setExporting(true);
    try {
      const rallyLogs = await loadRallyLogs(matches.map((m) => m.id));
      const shared = await exportBackup({ categories, players, matches, videos, assessments, rallyLogs });
      if (!shared) notify(t('settings.exportError'), true);
    } catch {
      notify(t('settings.exportError'), true);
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
        notify(t('settings.importNothing'));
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
              notify(t('settings.imported'));
            },
          },
        ],
      );
    } catch (error) {
      const reason = error instanceof BackupError ? error.reason : null;
      notify(
        reason === 'newer'
          ? t('settings.importNewer')
          : reason === 'invalid'
            ? t('settings.importInvalid')
            : t('settings.importError'),
        true,
      );
    } finally {
      setImporting(false);
    }
  };

  return { exporting, importing, handleExport, handleImport };
}
