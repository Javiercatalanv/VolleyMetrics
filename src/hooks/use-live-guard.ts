import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useTranslation } from '@/i18n';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';

/**
 * Only one match can be scored live at a time, and starting one replaces the
 * current one. Wrap anything that starts a live match in this: it runs when the
 * way is clear, and otherwise points to the match already in progress — which
 * may be in another category, where its banner isn't shown.
 */
export function useLiveGuard() {
  const router = useRouter();
  const { t } = useTranslation();
  const categories = useTeamStore((s) => s.categories);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);

  return (startNew: () => void) => {
    // Read fresh, not from a render: the check has to see the real current state.
    const live = useLiveStore.getState().live;
    if (!live) {
      startNew();
      return;
    }

    const category = categories.find((c) => c.id === live.categoryId);
    Alert.alert(
      t('live.alreadyTitle'),
      t('live.alreadyBody', { opponent: live.opponent, category: category?.name ?? '—' }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('live.goToIt'),
          onPress: () => {
            if (category) setActiveCategory(category.id);
            router.push('/match/live');
          },
        },
      ],
    );
  };
}
