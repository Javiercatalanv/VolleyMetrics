import { Stack, useLocalSearchParams } from 'expo-router';
import { FileText, Image as ImageIcon, Share2, UserX } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { DesktopShareMatch } from '@/components/desktop/forms/share';
import { MatchShareCard } from '@/components/match-share-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { useDesktop } from '@/constants/layout';
import { Colors, Spacing } from '@/constants/theme';
import { useShareMatch } from '@/hooks/forms/use-share-match';
import { useTranslation } from '@/i18n';
import { matchReport, type MatchReport } from '@/lib/report';
import { useTeamStore } from '@/store/useTeamStore';
import type { Match, Player } from '@/types';

/**
 * A finished match, shared so anyone can read it: as an image or a PDF for
 * people, or as the app's own file for another coach to import.
 */
export default function ShareMatchScreen() {
  const { t } = useTranslation();
  const desktop = useDesktop();

  const { id } = useLocalSearchParams<{ id: string }>();
  const match = useTeamStore((s) => s.matches.find((m) => m.id === id));
  const players = useTeamStore((s) => s.players);
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const report = useMemo(() => (match ? matchReport(match, playerById) : null), [match, playerById]);

  if (!match || !report) {
    return (
      <Screen edges={{ top: false, bottom: true }}>
        <EmptyState icon={UserX} title={t('matches.empty')} body={t('matches.emptyBody')} />
      </Screen>
    );
  }

  const Share = desktop ? DesktopShareMatch : PhoneShareMatch;
  return <Share match={match} report={report} playerById={playerById} />;
}

function PhoneShareMatch({
  match,
  report,
  playerById,
}: {
  match: Match;
  report: MatchReport;
  playerById: Map<string, Player>;
}) {
  const { t } = useTranslation();
  const { cardRef, busy, teamName, shareImage, sharePdf, shareFile } = useShareMatch(match, report, playerById);

  return (
    <>
      <Stack.Screen options={{ title: t('share.title') }} />
      <Screen edges={{ top: false, bottom: true }}>
        <SectionHeader title={t('share.preview')} />
        {/* The card is captured exactly as shown here; collapsable keeps its view for the capture. */}
        <View style={[styles.stage, { backgroundColor: Colors.light.surfaceSunken }]}>
          <View ref={cardRef} collapsable={false}>
            <MatchShareCard match={match} report={report} teamName={teamName} />
          </View>
        </View>

        <View style={styles.options}>
          <Option
            label={t('share.image')}
            icon={ImageIcon}
            primary
            loading={busy === 'image'}
            onPress={shareImage}
          />
          <Option
            label={t('share.pdf')}
            icon={FileText}
            loading={busy === 'pdf'}
            onPress={sharePdf}
          />
          <Option
            label={t('share.file')}
            icon={Share2}
            loading={busy === 'file'}
            onPress={shareFile}
          />
        </View>
      </Screen>
    </>
  );
}

function Option({
  label,
  icon,
  primary,
  loading,
  onPress,
}: {
  label: string;
  icon: typeof FileText;
  primary?: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  return (
    <Card tone="flat" style={styles.option}>
      <Button
        label={label}
        icon={icon}
        variant={primary ? 'primary' : 'secondary'}
        fullWidth
        loading={loading}
        onPress={onPress}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  // A neutral stage around the card, so its edges read as the image's edges.
  stage: { alignItems: 'center', borderRadius: 16, padding: Spacing.lg },
  options: { gap: Spacing.md, marginTop: Spacing.xl },
  option: { gap: Spacing.sm },
});
