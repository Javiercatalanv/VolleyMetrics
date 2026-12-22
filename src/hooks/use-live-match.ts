import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { toMatch } from '@/lib/live';
import { rallyLogOf } from '@/lib/rallies';
import { saveRallyLog } from '@/store/rally-logs';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';

/** What both live screens, the phone's and the desktop's, do with the match as a whole. */
export function useLiveMatch() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();
  const callTimeout = useLiveStore((s) => s.timeout);
  const removeTimeout = useLiveStore((s) => s.removeTimeout);
  const discard = useLiveStore((s) => s.discard);
  const addMatch = useTeamStore((s) => s.addMatch);

  const timeout = (team: 'us' | 'them') => {
    const id = callTimeout(team);
    if (!id) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    toast({
      message: t('timeout.called', { team: team === 'us' ? t('matches.us') : t('matches.them') }),
      actionLabel: t('common.undo'),
      onAction: () => removeTimeout(id),
    });
  };

  /** Saves the match to the history, after asking. */
  const finish = () => {
    Alert.alert(t('live.finishConfirm'), t('live.finishBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.save'),
        onPress: async () => {
          // Read now, not when asked: points may have been added since.
          const { live } = useLiveStore.getState();
          if (!live) return;
          // A match started before categories existed belongs to whichever one is open.
          const categoryId = live.categoryId ?? useTeamStore.getState().activeCategoryId;
          const saved = addMatch({ ...toMatch(live), categoryId });
          // The live match stays until its rallies are safe in their own key.
          await saveRallyLog(saved.id, rallyLogOf(live)).catch(() => {});
          discard();
          router.replace(`/match/${saved.id}`);
          toast({ message: t('live.saved') });
        },
      },
    ]);
  };

  const confirmDiscard = () => {
    Alert.alert(t('live.discardConfirm'), t('live.discardBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          discard();
          router.replace('/matches');
        },
      },
    ]);
  };

  return { timeout, finish, confirmDiscard };
}
