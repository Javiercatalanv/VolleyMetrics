import { useRef, useState } from 'react';
import type { View } from 'react-native';

import { SHARE_CARD_WIDTH } from '@/components/match-share-card';
import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { shareAs, shareClubFile } from '@/lib/backup';
import { captureView, printPdf } from '@/lib/capture';
import { matchFileName, reportHtml, type MatchReport } from '@/lib/report';
import { matchBundle } from '@/lib/transfer';
import { loadRallyLog } from '@/store/rally-logs';
import { useTeamStore } from '@/store/useTeamStore';
import type { Match, Player } from '@/types';

type Busy = 'image' | 'pdf' | 'file' | null;

/** The three ways out of the app for a finished match, for both layouts. */
export function useShareMatch(match: Match, report: MatchReport, playerById: Map<string, Player>) {
  const toast = useToast();
  const { t, locale, formatDate } = useTranslation();
  const category = useTeamStore((s) => s.categories.find((c) => c.id === match.categoryId));
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState<Busy>(null);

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
      const uri = await captureView(cardRef, SHARE_CARD_WIDTH * 3);
      return shareAs(uri, name, 'png');
    });

  const sharePdf = () =>
    run('pdf', async () => {
      const html = reportHtml(match, report, { t, locale, formatDate, teamName, playerById });
      const uri = await printPdf(html);
      return uri ? shareAs(uri, name, 'pdf') : true;
    });

  const shareFile = () =>
    run('file', async () => {
      const bundle = matchBundle(useTeamStore.getState(), match.id, await loadRallyLog(match.id));
      return bundle ? shareClubFile(bundle, `${name}.json`) : false;
    });

  return { cardRef, busy, teamName, shareImage, sharePdf, shareFile };
}
