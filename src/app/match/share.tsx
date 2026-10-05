import * as Print from 'expo-print';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FileText, Image as ImageIcon, Share2, UserX } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { MatchShareCard, SHARE_CARD_WIDTH } from '@/components/match-share-card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { useToast } from '@/components/ui/toast';
import { Colors, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { shareAs, shareClubFile } from '@/lib/backup';
import { matchFileName, matchReport, reportHtml } from '@/lib/report';
import { matchBundle } from '@/lib/transfer';
import { useTeamStore } from '@/store/useTeamStore';

type Busy = 'image' | 'pdf' | 'file' | null;

/**
 * A finished match, shared so anyone can read it: as an image or a PDF for
 * people, or as the app's own file for another coach to import.
 */
export default function ShareMatchScreen() {
  const toast = useToast();
  const { t, locale, formatDate } = useTranslation();

  const { id } = useLocalSearchParams<{ id: string }>();
  const match = useTeamStore((s) => s.matches.find((m) => m.id === id));
  const players = useTeamStore((s) => s.players);
  const category = useTeamStore((s) => s.categories.find((c) => c.id === match?.categoryId));
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const report = useMemo(() => (match ? matchReport(match, playerById) : null), [match, playerById]);

  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState<Busy>(null);

  if (!match || !report) {
    return (
      <Screen edges={{ top: false, bottom: true }}>
        <EmptyState icon={UserX} title={t('matches.empty')} body={t('matches.emptyBody')} />
      </Screen>
    );
  }

  const teamName = category?.name ?? t('matches.us');
  // One readable name for all three: "Sub18 vs Club Deportivo Sur (2026-09-20)".
  const name = matchFileName(teamName, match);

  const run = async (what: Exclude<Busy, null>, task: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(what);
    try {
      if (!(await task())) toast({ message: t('share.error') });
    } catch {
      toast({ message: t('share.error') });
    } finally {
      setBusy(null);
    }
  };

  const shareImage = () =>
    run('image', async () => {
      // Three times the card's size: crisp on any phone that receives it.
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: SHARE_CARD_WIDTH * 3,
      });
      return shareAs(uri, name, 'png');
    });

  const sharePdf = () =>
    run('pdf', async () => {
      const html = reportHtml(match, report, { t, locale, formatDate, teamName, playerById });
      // A4 in points.
      const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
      return shareAs(uri, name, 'pdf');
    });

  const shareFile = () =>
    run('file', async () => {
      const bundle = matchBundle(useTeamStore.getState(), match.id);
      return bundle ? shareClubFile(bundle, `${name}.json`) : false;
    });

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
