import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { todayISO } from '@/lib/format';
import { useTeamStore } from '@/store/useTeamStore';
import { emptyStat, type LossCause, type PlayerMatchStat, type SetScore, type StatKey, type Venue } from '@/types';

export const MAX_SETS = 5;

/** A finished match being entered or corrected, for the phone's form and the desktop's dialog. */
export function useMatchForm() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);
  const matches = useTeamStore((s) => s.matches);
  const addMatch = useTeamStore((s) => s.addMatch);
  const updateMatch = useTeamStore((s) => s.updateMatch);
  const removeMatch = useTeamStore((s) => s.removeMatch);
  const restoreMatch = useTeamStore((s) => s.restoreMatch);

  const existing = matches.find((m) => m.id === id);
  // A match stays in its own category, even if another one is open while editing it.
  const categoryId = existing?.categoryId ?? activeCategoryId;

  // That category's active roster. Anyone who already has a line in this match
  // stays selectable too — inactive, or since moved to another category.
  const lineup = useMemo(
    () =>
      players.filter(
        (p) =>
          (p.active && p.categoryIds.includes(categoryId)) ||
          existing?.stats.some((s) => s.playerId === p.id),
      ),
    [players, existing, categoryId],
  );

  const [opponent, setOpponent] = useState(existing?.opponent ?? '');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [venue, setVenue] = useState<Venue>(existing?.venue ?? 'home');
  const [competition, setCompetition] = useState(existing?.competition ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [opponentErrors, setOpponentErrors] = useState(existing?.opponentErrors ?? 0);
  const [pointsLost, setPointsLost] = useState<Partial<Record<LossCause, number>>>(
    existing?.pointsLost ?? {},
  );
  const [sets, setSets] = useState<SetScore[]>(
    existing?.sets.length ? existing.sets : [{ us: 0, them: 0 }],
  );
  const [statLines, setStatLines] = useState<Record<string, PlayerMatchStat>>(() =>
    Object.fromEntries(
      lineup.map((p) => [
        p.id,
        existing?.stats.find((s) => s.playerId === p.id) ?? emptyStat(p.id),
      ]),
    ),
  );
  const [playedIds, setPlayedIds] = useState<Set<string>>(
    () => new Set(existing?.stats.map((s) => s.playerId) ?? []),
  );
  const [errors, setErrors] = useState<{ opponent?: string; sets?: string }>({});

  const setStat = (playerId: string, key: StatKey, value: number) => {
    setStatLines((prev) => ({
      ...prev,
      [playerId]: { ...(prev[playerId] ?? emptyStat(playerId)), [key]: value },
    }));
    // Recording a number means they were on court; no need to flip a toggle too.
    if (value > 0) setPlayedIds((prev) => new Set(prev).add(playerId));
  };

  const togglePlayed = (playerId: string, played: boolean) =>
    setPlayedIds((prev) => {
      const next = new Set(prev);
      if (played) next.add(playerId);
      else next.delete(playerId);
      return next;
    });

  const validate = () => {
    const next: typeof errors = {};

    if (!opponent.trim()) next.opponent = t('matches.errorOpponent');

    const scored = sets.filter((s) => s.us > 0 || s.them > 0);
    if (scored.length === 0) {
      next.sets = t('matches.errorSets');
    } else {
      const tieIndex = scored.findIndex((s) => s.us === s.them);
      if (tieIndex >= 0) next.sets = t('matches.errorSetTie', { n: tieIndex + 1 });
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = () => {
    if (!validate()) return;

    const scoredSets = sets.filter((s) => s.us > 0 || s.them > 0);
    // The per-set stats of a match scored live stay only while its sets still line up with them.
    const sameSets =
      existing?.sets.length === scoredSets.length &&
      existing.sets.every((s, i) => s.us === scoredSets[i].us && s.them === scoredSets[i].them);

    const payload = {
      categoryId,
      opponent: opponent.trim(),
      date,
      venue,
      competition: competition.trim() || undefined,
      notes: notes.trim() || undefined,
      sets: scoredSets,
      setStats: sameSets ? existing?.setStats : undefined,
      stats: [...playedIds].map((playerId) => statLines[playerId] ?? emptyStat(playerId)),
      opponentErrors: opponentErrors > 0 ? opponentErrors : undefined,
      pointsLost: Object.values(pointsLost).some((n) => n > 0)
        ? (Object.fromEntries(
            Object.entries(pointsLost).filter(([, n]) => n > 0),
          ) as Partial<Record<LossCause, number>>)
        : undefined,
    };

    if (existing) updateMatch(existing.id, payload);
    else addMatch(payload);
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('matches.deleteConfirm'), t('matches.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeMatch(existing.id);
          router.dismissTo('/matches');
          toast({
            message: t('matches.deleted'),
            actionLabel: t('common.undo'),
            onAction: () => restoreMatch(existing),
          });
        },
      },
    ]);
  };

  return {
    existing,
    lineup,
    opponent,
    setOpponent,
    date,
    setDate,
    venue,
    setVenue,
    competition,
    setCompetition,
    notes,
    setNotes,
    sets,
    addSet: () => setSets((prev) => [...prev, { us: 0, them: 0 }]),
    removeSet: (index: number) => setSets((prev) => prev.filter((_, i) => i !== index)),
    setScore: (index: number, side: 'us' | 'them', value: number) =>
      setSets((prev) => prev.map((s, i) => (i === index ? { ...s, [side]: value } : s))),
    opponentErrors,
    setOpponentErrors,
    pointsLost,
    setCause: (cause: LossCause, value: number) => setPointsLost((prev) => ({ ...prev, [cause]: value })),
    statOf: (playerId: string) => statLines[playerId] ?? emptyStat(playerId),
    setStat,
    playedIds,
    togglePlayed,
    errors,
    save,
    confirmDelete,
  };
}
