import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { useLineup } from '@/hooks/forms/use-lineup';
import { useTranslation } from '@/i18n';
import { currentSetIndex } from '@/lib/live';
import {
  emptyLineup,
  hasAnyone,
  rotationBaseFor,
  rotationState,
  servingFromPoints,
  suggestedFirstServer,
  type Side,
} from '@/lib/rotation';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { Lineup, LiveMatch } from '@/types';

/**
 * What to show first: this set's positions as they stand now if already set up;
 * otherwise the previous set's starting positions, since teams often keep them.
 * The Libero comes along the same way. `undefined` leaves them to the defaults.
 */
const startingPoint = (
  live: LiveMatch,
  setIndex: number,
): { us: Lineup<string>; them: Lineup<string>; libero?: string | null; liberoFor?: string[] } => {
  const current = rotationBaseFor(live, setIndex);
  if (current) {
    const now = rotationState(live, current);
    return { us: now.us, them: now.them, libero: current.libero ?? null, liberoFor: now.liberoFor };
  }
  const previous = rotationBaseFor(live, setIndex - 1);
  return previous
    ? { us: previous.us, them: previous.them, libero: previous.libero ?? null, liberoFor: previous.liberoFor }
    : { us: emptyLineup<string>(), them: emptyLineup<string>() };
};

/** Where both teams stand in the current set and who serves, for the phone's form and the desktop's dialog. */
export function useRotationForm(live: LiveMatch) {
  const router = useRouter();
  const { t } = useTranslation();
  const setRotation = useLiveStore((s) => s.setRotation);
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  const setIndex = currentSetIndex(live);
  // Once points are played, who serves is a fact, not a choice.
  const knownServer = servingFromPoints(live, setIndex);
  const [pickedServer, setPickedServer] = useState<Side>(() => suggestedFirstServer(live, setIndex) ?? 'us');
  const serving = knownServer ?? pickedServer;

  const categoryId = live.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const lineup = useLineup({ categoryId, roster, playerById, initial: () => startingPoint(live, setIndex) });
  const [them, setThem] = useState<Lineup<string>>(() => startingPoint(live, setIndex).them);
  const [error, setError] = useState<string>();

  const save = () => {
    const cleanThem = them.map((n) => (n && n.trim() ? n.trim() : null));
    if (lineup.unfinished) {
      setError(t('rotation.errorUnfinished'));
      return;
    }
    if (!hasAnyone(lineup.us) && !hasAnyone(cleanThem)) {
      setError(t('rotation.errorEmpty'));
      return;
    }
    if (lineup.libero && lineup.liberoFor.length === 0) {
      setError(t('rotation.errorLiberoFor'));
      return;
    }
    setRotation({
      serving,
      us: lineup.us,
      them: cleanThem,
      libero: lineup.libero ?? undefined,
      liberoFor: lineup.liberoFor,
    });
    router.back();
  };

  return {
    setIndex,
    roster,
    playerById,
    knownServer,
    pickedServer,
    setPickedServer,
    serving,
    lineup,
    them,
    /** Their jersey number in a position, digits only. */
    setTheirs: (index: number, value: string) =>
      setThem((prev) => prev.map((slot, i) => (i === index ? value.replace(/\D/g, '').slice(0, 2) || null : slot))),
    error,
    clearError: () => setError(undefined),
    save,
  };
}
