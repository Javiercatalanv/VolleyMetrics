import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { canScore, currentSetIndex } from '@/lib/live';
import { lineupNow } from '@/lib/rotation';
import { givesPoint, nextDelay, recordOf, sendsOff, warningShown, type Offender } from '@/lib/sanctions';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { LiveMatch, SanctionKind, SanctionedMember } from '@/types';

/** What the scorer picks; a delay becomes a warning or a penalty by the rule itself. */
export type Choice = 'warning' | 'penalty' | 'expulsion' | 'disqualification' | 'delay';
export const CHOICES: Choice[] = ['warning', 'penalty', 'expulsion', 'disqualification', 'delay'];
export const MEMBERS: SanctionedMember[] = ['player', 'coach', 'staff'];

/** A card being recorded, with what the rules make of it (FIVB 16, 21), for both layouts. */
export function useSanction(live: LiveMatch) {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const sanction = useLiveStore((s) => s.sanction);
  const removeSanction = useLiveStore((s) => s.removeSanction);
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  const [team, setTeam] = useState<'us' | 'them'>('us');
  const [choice, setChoice] = useState<Choice>();
  const [member, setMember] = useState<SanctionedMember>('player');
  const [playerId, setPlayerId] = useState<string>();
  const [number, setNumber] = useState('');

  const categoryId = live.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const setIndex = currentSetIndex(live);
  const teamName = (side: 'us' | 'them') => (side === 'us' ? t('matches.us') : t('matches.them'));
  const other = team === 'us' ? 'them' : 'us';
  const open = canScore(live);
  const kind: SanctionKind | undefined = choice === 'delay' ? nextDelay(live, team) : choice;
  const yellowUsed = warningShown(live, team);

  // Delay cards belong to the team; misconduct cards to one member (16.2.1, 21.4.1).
  const offender: Offender =
    choice === 'delay'
      ? { member: 'team' }
      : {
          member,
          playerId: team === 'us' ? playerId : undefined,
          number: team === 'them' ? number.trim() : undefined,
        };
  const needsPlayer = choice !== 'delay' && member === 'player' && team === 'us' && !playerId;
  const record = choice && choice !== 'delay' ? recordOf(live, team, offender) : [];
  const ready = open && !!kind && !needsPlayer && !(kind === 'warning' && yellowUsed);

  const effect = (option: Choice) => {
    const shown = option === 'delay' ? nextDelay(live, team) : option;
    return t(`sanctions.effect.${shown}`, { team: teamName(other) });
  };

  const confirm = () => {
    if (!kind || !ready) return;
    const id = sanction({
      team,
      kind,
      member: offender.member,
      playerId: offender.playerId,
      number: offender.number || undefined,
    });
    if (!id) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const message = givesPoint(kind)
      ? t('sanctions.recordedPoint', {
          kind: t(`sanctions.kind.${kind}`),
          team: teamName(team),
          other: teamName(other),
        })
      : t('sanctions.recorded', { kind: t(`sanctions.kind.${kind}`), team: teamName(team) });
    toast({ message, actionLabel: t('common.undo'), onAction: () => removeSanction(id) });

    // Sent off while on court: the substitution comes first, right now (21.3.2.1, 15.8).
    const onCourt = lineupNow(live)?.includes(offender.playerId ?? '');
    if (sendsOff(kind) && team === 'us' && offender.playerId && onCourt) {
      router.replace({
        pathname: '/match/substitution',
        params: { out: offender.playerId, reason: 'sanction' },
      });
    } else {
      router.back();
    }
  };

  const history = live.sanctions ?? [];
  const who = (s: (typeof history)[number]) => {
    if (s.member === 'player') {
      const player = s.playerId ? playerById.get(s.playerId) : undefined;
      if (player) return `#${player.number} ${player.name}`;
      if (s.number) return `#${s.number}`;
    }
    return t(`sanctions.member.${s.member}`);
  };

  const undoLast = () => {
    if (history.length === 0) return;
    removeSanction(history[history.length - 1].id);
    toast({ message: t('sanctions.undone') });
  };

  return {
    setIndex,
    roster,
    open,
    team,
    setTeam: (next: 'us' | 'them') => {
      setTeam(next);
      setPlayerId(undefined);
      setNumber('');
    },
    choice,
    setChoice,
    kind,
    yellowUsed,
    effect,
    member,
    setMember: (next: SanctionedMember) => {
      setMember(next);
      setPlayerId(undefined);
    },
    playerId,
    togglePlayer: (id: string) => setPlayerId((current) => (current === id ? undefined : id)),
    number,
    setNumber: (value: string) => setNumber(value.replace(/\D/g, '').slice(0, 2)),
    needsPlayer,
    record,
    ready,
    confirm,
    history,
    who,
    teamName,
    undoLast,
  };
}
