import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { snapshotPlayer, useTeamStore } from '@/store/useTeamStore';
import type { Position } from '@/types';

/** A player being added or edited: the phone's form and the desktop's dialog are two views of it. */
export function usePlayerForm() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const players = useTeamStore((s) => s.players);
  const categories = useTeamStore((s) => s.categories);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);
  const addPlayer = useTeamStore((s) => s.addPlayer);
  const updatePlayer = useTeamStore((s) => s.updatePlayer);
  const removePlayer = useTeamStore((s) => s.removePlayer);
  const restorePlayer = useTeamStore((s) => s.restorePlayer);

  const existing = players.find((p) => p.id === id);

  const [number, setNumber] = useState(existing ? String(existing.number) : '');
  const [name, setName] = useState(existing?.name ?? '');
  const [positions, setPositions] = useState<Position[]>(existing?.positions ?? []);
  const [active, setActive] = useState(existing?.active ?? true);
  // New players join the category currently open.
  const [categoryIds, setCategoryIds] = useState<string[]>(
    existing?.categoryIds ?? [activeCategoryId],
  );
  const [errors, setErrors] = useState<{
    name?: string;
    number?: string;
    positions?: string;
    categories?: string;
  }>({});

  const validate = () => {
    const next: typeof errors = {};

    if (!name.trim()) next.name = t('team.errorName');

    const parsed = Number.parseInt(number, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 99) {
      next.number = t('team.errorNumber');
    } else {
      // Numbers only need to be unique inside a squad: Sub18 and Sub20 can both have a #7.
      const clash = players.find(
        (p) =>
          p.number === parsed &&
          p.id !== existing?.id &&
          p.categoryIds.some((id) => categoryIds.includes(id)),
      );
      if (clash) next.number = t('team.errorNumberTaken', { number: parsed, name: clash.name });
    }

    if (positions.length === 0) next.positions = t('team.errorPositions');
    if (categoryIds.length === 0) next.categories = t('team.errorCategories');

    setErrors(next);
    return next;
  };

  /** Saves and closes; or stays, and returns what is wrong. */
  const save = () => {
    const found = validate();
    if (Object.keys(found).length > 0) return found;
    const payload = {
      number: Number.parseInt(number, 10),
      name: name.trim(),
      positions,
      active,
      categoryIds,
    };
    if (existing) updatePlayer(existing.id, payload);
    else addPlayer(payload);
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    const player = existing;
    Alert.alert(t('team.deleteConfirm', { name: player.name }), t('team.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          const snapshot = snapshotPlayer(player.id);

          removePlayer(player.id);
          // Straight back to the roster: the profile underneath no longer exists.
          router.dismissTo('/team');
          toast({
            message: t('team.deleted'),
            actionLabel: t('common.undo'),
            onAction: () => restorePlayer(player, snapshot),
          });
        },
      },
    ]);
  };

  return {
    existing,
    categories,
    number,
    setNumber,
    name,
    setName,
    positions,
    setPositions: (next: Position[]) => {
      setPositions(next);
      if (next.length > 0) setErrors((prev) => ({ ...prev, positions: undefined }));
    },
    active,
    setActive,
    categoryIds,
    setCategoryIds: (next: string[]) => {
      setCategoryIds(next);
      if (next.length > 0) setErrors((prev) => ({ ...prev, categories: undefined }));
    },
    errors,
    validate,
    save,
    confirmDelete,
  };
}
