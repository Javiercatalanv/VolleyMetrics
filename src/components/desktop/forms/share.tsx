import { Stack } from 'expo-router';
import { FileText, Image as ImageIcon, Share2 } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MatchShareCard } from '@/components/match-share-card';
import { Colors } from '@/constants/theme';
import { useShareMatch } from '@/hooks/forms/use-share-match';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { MatchReport } from '@/lib/report';
import type { Match, Player } from '@/types';

import { ActionRow } from './parts';

/** The report as it will look, beside the three ways to send it. */
export function DesktopShareMatch({
  match,
  report,
  playerById,
}: {
  match: Match;
  report: MatchReport;
  playerById: Map<string, Player>;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const { cardRef, busy, teamName, shareImage, sharePdf, shareFile } = useShareMatch(match, report, playerById);

  return (
    <View style={[styles.columns, { backgroundColor: colors.surface }]}>
      <Stack.Screen options={{ title: t('share.title') }} />
      {/* A neutral stage around the card, so its edges read as the image's edges. */}
      <ScrollView
        style={[styles.stage, { backgroundColor: Colors.light.surfaceSunken }]}
        contentContainerStyle={styles.stageBody}>
        {/* The card is captured exactly as shown here. */}
        <View ref={cardRef}>
          <MatchShareCard match={match} report={report} teamName={teamName} />
        </View>
      </ScrollView>
      <View style={styles.options}>
        <ActionRow
          label={t('share.image')}
          hint={t('desktop.form.imageHint')}
          icon={ImageIcon}
          busy={busy === 'image'}
          disabled={!!busy}
          onPress={shareImage}
        />
        <ActionRow
          label={t('share.pdf')}
          hint={t('desktop.form.pdfHint')}
          icon={FileText}
          busy={busy === 'pdf'}
          disabled={!!busy}
          onPress={sharePdf}
        />
        <ActionRow
          label={t('share.file')}
          hint={t('desktop.form.fileHint')}
          icon={Share2}
          busy={busy === 'file'}
          disabled={!!busy}
          onPress={shareFile}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexShrink: 1, minHeight: 0 },
  stage: { flexGrow: 0, flexShrink: 0, width: 424 },
  stageBody: { alignItems: 'center', paddingVertical: 24 },
  options: { flex: 1, minWidth: 0, padding: 24, gap: 10 },
});
