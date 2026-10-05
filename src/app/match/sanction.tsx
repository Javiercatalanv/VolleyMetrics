import * as Haptics from 'expo-haptics';
import { Redirect, Stack, useRouter } from 'expo-router';
import { Undo2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { PlayerChips } from '@/components/player-chips';
import { SanctionCards } from '@/components/sanction-cards';
import { Button } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { ChoiceChips, SegmentedControl, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, Divider, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { canScore, currentSetIndex, currentSetIsComplete, isMatchComplete } from '@/lib/live';
import { lineupNow } from '@/lib/rotation';
import {
  givesPoint,
  isDelay,
  nextDelay,
  recordOf,
  sendsOff,
  warningShown,
  type Offender,
} from '@/lib/sanctions';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { SanctionKind, SanctionedMember } from '@/types';

/** What the scorer picks; a delay becomes a warning or a penalty by the rule itself. */
type Choice = 'warning' | 'penalty' | 'expulsion' | 'disqualification' | 'delay';
const CHOICES: Choice[] = ['warning', 'penalty', 'expulsion', 'disqualification', 'delay'];
const MEMBERS: SanctionedMember[] = ['player', 'coach', 'staff'];

/** A card shown in the current set, to us or to them, with what it brings (FIVB 16, 21). */
export default function SanctionScreen() {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { t } = useTranslation();

  const live = useLiveStore((s) => s.live);
  const sanction = useLiveStore((s) => s.sanction);
  const removeSanction = useLiveStore((s) => s.removeSanction);
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  const [team, setTeam] = useState<'us' | 'them'>('us');
  const [choice, setChoice] = useState<Choice>();
  const [member, setMember] = useState<SanctionedMember>('player');
  const [playerId, setPlayerId] = useState<string>();
  const [number, setNumber] = useState('');

  const categoryId = live?.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  if (!live) return <Redirect href="/matches" />;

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

  const form = (
    <>
      {!open ? (
        <Card tone="flat" style={styles.notice}>
          <Text variant="bodyStrong" accessibilityRole="alert">
            {isMatchComplete(live)
              ? t('sanctions.matchOver')
              : currentSetIsComplete(live)
                ? t('sanctions.closeSetFirst')
                : ''}
          </Text>
        </Card>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('sanctions.team')} />
        <SegmentedControl<'us' | 'them'>
          accessibilityLabel={t('sanctions.team')}
          value={team}
          onChange={(next) => {
            setTeam(next);
            setPlayerId(undefined);
            setNumber('');
          }}
          options={[
            { value: 'us', label: t('matches.us') },
            { value: 'them', label: t('matches.them') },
          ]}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('sanctions.what')} />
        <Card tone="flat" padded={false}>
          {CHOICES.map((option, index) => {
            const shown: SanctionKind = option === 'delay' ? nextDelay(live, team) : option;
            const blocked = option === 'warning' && yellowUsed;
            const selected = choice === option;
            return (
              <View key={option}>
                {index > 0 ? <Divider /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: blocked || !open }}
                  accessibilityLabel={`${t(option === 'delay' ? 'sanctions.kind.delay' : `sanctions.kind.${option}`)}, ${t(
                    `sanctions.cards.${option === 'delay' ? 'delay' : option}`,
                  )}. ${blocked ? t('sanctions.warningUsed') : effect(option)}`}
                  disabled={blocked || !open}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync();
                    setChoice(option);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && { backgroundColor: colors.primarySoft },
                    (blocked || !open) && styles.disabled,
                    pressed && styles.pressed,
                  ]}>
                  <View style={styles.cardSlot}>
                    <SanctionCards kind={shown} size={22} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="subheading">
                      {t(option === 'delay' ? 'sanctions.kind.delay' : `sanctions.kind.${option}`)}
                      <Text variant="caption" color="textMuted">
                        {'  '}
                        {t(`sanctions.cards.${option === 'delay' ? 'delay' : option}`)}
                      </Text>
                    </Text>
                    <Text variant="caption" color={blocked ? 'textMuted' : 'textSecondary'}>
                      {blocked ? t('sanctions.warningUsed') : effect(option)}
                    </Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </Card>
      </View>

      {choice && choice !== 'delay' ? (
        <View style={styles.section}>
          <SectionHeader title={t('sanctions.who')} />
          <ChoiceChips<SanctionedMember>
            accessibilityLabel={t('sanctions.who')}
            value={member}
            onChange={(next) => {
              setMember(next);
              setPlayerId(undefined);
            }}
            options={MEMBERS.map((m) => ({ value: m, label: t(`sanctions.member.${m}`) }))}
          />
          {member === 'player' ? (
            <View style={styles.who}>
              {team === 'us' ? (
                <PlayerChips
                  players={roster}
                  selectedId={playerId}
                  onPress={(player) => setPlayerId(player.id === playerId ? undefined : player.id)}
                />
              ) : (
                <TextField
                  label={t('sanctions.theirNumber')}
                  value={number}
                  onChangeText={(value) => setNumber(value.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  placeholder="—"
                />
              )}
            </View>
          ) : null}
          {record.length > 0 ? (
            <Text variant="caption" color="textSecondary" style={styles.record}>
              {t('sanctions.record', {
                cards: record.map((s) => t(`sanctions.kind.${s.kind}`)).join(', '),
              })}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Button
        label={
          kind ? t('sanctions.confirm', { kind: t(`sanctions.kind.${kind}`) }) : t('sanctions.what')
        }
        size="lg"
        fullWidth
        disabled={!ready}
        onPress={confirm}
        style={styles.section}
      />
      {needsPlayer && choice ? (
        <Text variant="caption" color="textMuted" style={styles.record}>
          {t('sanctions.pickPlayer')}
        </Text>
      ) : null}
    </>
  );

  const log = (
    <>
      <View style={styles.section}>
        <SectionHeader title={t('sanctions.history')} />
        {history.length === 0 ? (
          <Text variant="caption" color="textMuted">
            {t('sanctions.historyEmpty')}
          </Text>
        ) : (
          <Card tone="flat" padded={false}>
            {history.map((s, index) => (
              <View key={s.id}>
                {index > 0 ? <Divider /> : null}
                <View
                  accessible
                  accessibilityLabel={`${t(`sanctions.kind.${s.kind}`)}, ${teamName(s.team)}, ${who(s)}. ${t(
                    'sanctions.at',
                    { n: s.setIndex + 1, score: `${s.score.us}–${s.score.them}` },
                  )}`}
                  style={styles.logRow}>
                  <View style={styles.cardSlot}>
                    <SanctionCards kind={s.kind} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="label" numberOfLines={1}>
                      {t(`sanctions.kind.${s.kind}`)} · {teamName(s.team)}
                    </Text>
                    <Text variant="caption" color="textMuted" numberOfLines={1}>
                      {isDelay(s.kind) ? t('sanctions.member.team') : who(s)}
                    </Text>
                  </View>
                  <Text variant="caption" color="textMuted">
                    {t('sanctions.at', {
                      n: s.setIndex + 1,
                      score: `${s.score.us}–${s.score.them}`,
                    })}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}
        {history.length > 0 ? (
          <Button
            label={t('sanctions.undoLast')}
            icon={Undo2}
            variant="ghost"
            fullWidth
            onPress={() => {
              removeSanction(history[history.length - 1].id);
              toast({ message: t('sanctions.undone') });
            }}
            style={styles.undo}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('sanctions.rules')} />
        <Text variant="caption" color="textMuted">
          {t('sanctions.rulesBody')}
        </Text>
      </View>
    </>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('sanctions.title', { n: setIndex + 1 }) }} />
      <Screen edges={{ top: false, bottom: true }} wide>
        <Columns start={form} end={log} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { marginTop: Spacing.xl },
  notice: { marginTop: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + 16,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  cardSlot: { width: 40, alignItems: 'center' },
  who: { marginTop: Spacing.md },
  record: { marginTop: Spacing.sm },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  undo: { marginTop: Spacing.sm },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
