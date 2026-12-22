import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { currentSetIndex } from '@/lib/live';
import { onCourt as withLibero, setPoints, type RotationState } from '@/lib/rotation';
import { sanctionedOff, sanctionsOf, sendsOff } from '@/lib/sanctions';
import {
  MAX_SUBSTITUTIONS,
  pairings,
  regularCount,
  substitutionOptions,
  substitutionsIn,
  type SubstitutionBlock,
} from '@/lib/substitutions';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { LiveMatch } from '@/types';

/**
 * One of our substitutions, checked against the official rules as it's made: who
 * comes off, who may come on and why the rest can't. The phone's screen and the
 * desktop's dialog are two views of it.
 */
export function useSubstitution(live: LiveMatch, now: RotationState) {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const substitute = useLiveStore((s) => s.substitute);
  const removeSubstitution = useLiveStore((s) => s.removeSubstitution);
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  // Opened for a player just sent off: they come preselected.
  const params = useLocalSearchParams<{ out?: string; reason?: string }>();
  const [pickedOut, setPickedOut] = useState<string | null>(params.out ?? null);
  const [pickedIn, setPickedIn] = useState<string | null>(null);
  const [injury, setInjury] = useState(false);

  const categoryId = live.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const setIndex = currentSetIndex(live);
  const lineup = now.us;
  // What the court shows: the Libero standing in for whoever they replace.
  const shown = withLibero(now);
  const used = regularCount(live, setIndex);
  const history = substitutionsIn(live, setIndex);
  const exceptionalCount = history.filter((s) => s.exceptional).length;
  const pairs = pairings(live, setIndex);
  const onCourt = new Set(lineup.filter((id): id is string => id !== null));
  const bench = roster.filter((p) => !onCourt.has(p.id));

  // A pick that no longer applies (undone, or changed elsewhere) simply isn't one.
  const outId = pickedOut && onCourt.has(pickedOut) ? pickedOut : null;
  const liberoPicked = !!now.libero && pickedOut === now.libero.playerId;
  const outPlayer = outId ? playerById.get(outId) : undefined;
  // Expelled or disqualified: going off isn't a choice, and like an injury it
  // needs no rally and may be exceptional (15.8).
  const sentOffCard = outId
    ? [...sanctionsOf(live, 'us')].reverse().find((c) => c.playerId === outId && sendsOff(c.kind))
    : undefined;
  const forced = !!outId && sanctionedOff(live).has(outId);
  const options = outId ? substitutionOptions(live, outId, bench, injury || forced) : undefined;
  const noneAtAll = !!options && forced && !options.candidates.some((c) => c.verdict.ok);
  // Who can come on first; everyone else stays visible with the reason they can't.
  const candidates = options
    ? [...options.candidates].sort((a, b) => Number(b.verdict.ok) - Number(a.verdict.ok))
    : [];
  const chosen = candidates.find((c) => c.player.id === pickedIn && c.verdict.ok);

  const numberOf = (id: string) => playerById.get(id)?.number ?? '?';
  const reason = (block: SubstitutionBlock, playerId?: string) =>
    t(`subs.block.${block}`, {
      max: MAX_SUBSTITUTIONS,
      number: playerId ? numberOf(playerId) : (outPlayer?.number ?? '?'),
    });

  const pickOut = (index: number) => {
    const id = shown[index];
    if (!id) return;
    setPickedOut(id);
    setPickedIn(null);
  };

  const confirm = () => {
    if (!outId || !chosen || !chosen.verdict.ok) return;
    const id = substitute({
      out: outId,
      in: chosen.player.id,
      injury: injury && !forced,
      sanction: forced,
      exceptional: chosen.verdict.exceptional,
    });
    if (!id) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
    toast({
      message: t('subs.done', { out: numberOf(outId), in: chosen.player.number }),
      actionLabel: t('common.undo'),
      onAction: () => removeSubstitution(id),
    });
  };

  const undoLast = () => {
    const last = history[history.length - 1];
    if (!last) return;
    removeSubstitution(last.id);
    setPickedOut(null);
    setPickedIn(null);
    toast({ message: t('subs.undone') });
  };

  // The score when each substitution was made, for the log.
  const points = setPoints(live, setIndex);
  const scoreAt = (at: number) => {
    const before = points.slice(0, at);
    const us = before.filter((p) => p.team === 'us').length;
    return `${us}–${before.length - us}`;
  };

  return {
    lineup,
    shown,
    used,
    history,
    exceptionalCount,
    pairs,
    points,
    playerById,
    outId,
    outPlayer,
    liberoPicked,
    sentOffCard,
    forced,
    options,
    noneAtAll,
    candidates,
    chosen,
    injury,
    setInjury: (value: boolean) => {
      setInjury(value);
      setPickedIn(null);
    },
    pickOut,
    pickIn: setPickedIn,
    numberOf,
    reason,
    scoreAt,
    confirm,
    undoLast,
  };
}
