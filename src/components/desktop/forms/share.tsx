import { Stack } from 'expo-router';
import { FileText, Image as ImageIcon, Share2, type LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { MatchShareCard } from '@/components/match-share-card';
import { Colors } from '@/constants/theme';
import { useShareMatch } from '@/hooks/forms/use-share-match';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { MatchReport } from '@/lib/report';
import type { Match, Player } from '@/types';

import { T } from '../ui';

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

  const option = (label: string, hint: string, Icon: LucideIcon, working: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${hint}`}
      accessibilityState={{ busy: working, disabled: !!busy }}
      disabled={!!busy}
      onPress={onPress}
      style={({ hovered }) => [
        styles.option,
        { borderColor: colors.borderStrong, backgroundColor: hovered ? colors.surfaceAlt : colors.surface },
      ]}>
      <View style={styles.icon}>
        {working ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon size={20} color={colors.primaryTint} />}
      </View>
      <View style={styles.flex}>
        <T size={14} weight="semibold">
          {label}
        </T>
        <T size={12} color="textSecondary">
          {hint}
        </T>
      </View>
    </Pressable>
  );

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
        {option(t('share.image'), t('desktop.form.imageHint'), ImageIcon, busy === 'image', shareImage)}
        {option(t('share.pdf'), t('desktop.form.pdfHint'), FileText, busy === 'pdf', sharePdf)}
        {option(t('share.file'), t('desktop.form.fileHint'), Share2, busy === 'file', shareFile)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  columns: { flexDirection: 'row', flexShrink: 1, minHeight: 0 },
  stage: { flexGrow: 0, flexShrink: 0, width: 424 },
  stageBody: { alignItems: 'center', paddingVertical: 24 },
  options: { flex: 1, minWidth: 0, padding: 24, gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 6,
  },
  icon: { width: 24, alignItems: 'center' },
});
