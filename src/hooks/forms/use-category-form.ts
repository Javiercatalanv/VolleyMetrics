import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { categoryFootprint, isCategoryNameTaken } from '@/lib/categories';
import { useTeamStore } from '@/store/useTeamStore';

/** A squad being added or renamed, for the phone's form and the desktop's dialog. */
export function useCategoryForm() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const categories = useTeamStore((s) => s.categories);
  const addCategory = useTeamStore((s) => s.addCategory);
  const renameCategory = useTeamStore((s) => s.renameCategory);
  const removeCategory = useTeamStore((s) => s.removeCategory);
  const restoreClub = useTeamStore((s) => s.restoreClub);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);

  const existing = categories.find((c) => c.id === id);
  const canDelete = !!existing && categories.length > 1;

  const [name, setName] = useState(existing?.name ?? '');
  const [error, setError] = useState<string>();

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('categories.errorName'));
      return;
    }
    if (isCategoryNameTaken(categories, trimmed, existing?.id)) {
      setError(t('categories.errorTaken', { name: trimmed }));
      return;
    }
    if (existing) {
      renameCategory(existing.id, trimmed);
    } else {
      // A new category opens straight away, ready for its first players.
      setActiveCategory(addCategory(trimmed).id);
    }
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    const state = useTeamStore.getState();
    const footprint = categoryFootprint(state, existing.id);

    Alert.alert(
      t('categories.deleteConfirm', { name: existing.name }),
      t('categories.deleteBody', {
        matches: footprint.matches,
        videos: footprint.videos,
        players: footprint.onlyHere,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            // Everything it touches, so Undo can put the club back exactly.
            const { categories: c, players, matches, videos, assessments, activeCategoryId } =
              useTeamStore.getState();
            const snapshot = { categories: c, players, matches, videos, assessments };

            removeCategory(existing.id);
            router.back();
            toast({
              message: t('categories.deleted'),
              actionLabel: t('common.undo'),
              onAction: () => restoreClub(snapshot, activeCategoryId),
            });
          },
        },
      ],
    );
  };

  return {
    existing,
    canDelete,
    name,
    setName: (value: string) => {
      setName(value);
      if (error) setError(undefined);
    },
    error,
    save,
    confirmDelete,
  };
}
