import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, Stack, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeftRight,
  Check,
  Gift,
  Minus,
  RectangleVertical,
  RotateCw,
  Timer,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LostPointPanel } from '@/components/lost-point-panel';
import { ReceptionPanel, ServePanel } from '@/components/reception-panel';
import { ScoreTable } from '@/components/score-table';
import { SanctionCards } from '@/components/sanction-cards';
import { PlayerChips } from '@/components/player-chips';
import { Button, IconButton } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { Badge } from '@/components/ui/feedback';
import { ChoiceChips, SegmentedControl } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { useLandscape, useShortScreen, useWideLayout } from '@/constants/layout';
import { Fonts, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useGradeKeys } from '@/hooks/use-grade-keys';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import {
  TIMEOUTS_PER_SET,
  canScore,
  closedSetScores,
  currentScore,
  currentSetIndex,
  currentSetIsComplete,
  isMatchComplete,
  lastPointOf,
  lastUsPoint,
  setsWon,
  targetFor,
  timeoutsUsed,
  toMatch,
} from '@/lib/live';
import {
  currentServer,
  lastServer,
  lineupNow,
  playersOnCourt,
  rotationBaseFor,
  rotationNow,
  setPoints,
} from '@/lib/rotation';
import { rallyLogOf } from '@/lib/rallies';
import { receptionRally, serveRally } from '@/lib/reception';
import { sanctionedOff, sanctionsOf, sendsOff } from '@/lib/sanctions';
import { MAX_SUBSTITUTIONS, regularCount } from '@/lib/substitutions';
import { saveRallyLog } from '@/store/rally-logs';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { Player, PlayerPointKind } from '@/types';

export default function LiveMatchScreen() {
  // A scoreboard that sleeps mid-rally is useless.
  useKeepAwake();

  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { t } = useTranslation();

  const live = useLiveStore((s) => s.live);
  const addPoint = useLiveStore((s) => s.addPoint);
  const removeLastFor = useLiveStore((s) => s.removeLastFor);
  const attributeLast = useLiveStore((s) => s.attributeLast);
  const markOpponentError = useLiveStore((s) => s.markOpponentError);
  const explainLastLost = useLiveStore((s) => s.explainLastLost);
  const gradeReception = useLiveStore((s) => s.gradeReception);
  const gradeServe = useLiveStore((s) => s.gradeServe);
  const closeSet = useLiveStore((s) => s.closeSet);
  const discard = useLiveStore((s) => s.discard);
  const skipRotation = useLiveStore((s) => s.skipRotation);
  const callTimeout = useLiveStore((s) => s.timeout);
  const removeTimeout = useLiveStore((s) => s.removeTimeout);

  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);
  const addMatch = useTeamStore((s) => s.addMatch);

  const [kind, setKind] = useState<PlayerPointKind>('kill');
  // Which point the panel is about; picked by hand, it holds until the next point.
  const [pickedSide, setPickedSide] = useState<{
    side: 'us' | 'them';
    atPoints: number;
  }>();
  const wide = useWideLayout();
  // Only a phone on its side splits into a fixed and a scrolling column; upright, nothing changes.
  const landscape = useLandscape();
  const pinnedLayout = wide && landscape;
  const short = useShortScreen();

  // A match started before categories existed belongs to whichever one is open.
  const categoryId = live?.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  // On a laptop the rally just played is graded from the keyboard too.
  useGradeKeys(roster);

  // The store clears on finish/discard; redirect rather than render a null match.
  if (!live) return <Redirect href="/matches" />;

  const score = currentScore(live);
  const sets = setsWon(live);
  const setIndex = currentSetIndex(live);
  const target = targetFor(setIndex, live.bestOf);
  const setComplete = currentSetIsComplete(live);
  const matchComplete = isMatchComplete(live);
  // Locked from the winning point until the set is closed (or that point is taken off with −1).
  const scoringOpen = canScore(live);
  const last = lastUsPoint(live);
  // Asked once per set, never required: "Not now" and scoring both carry on without it.
  const hasRotation = !!rotationBaseFor(live, setIndex);
  const askRotation =
    !hasRotation && scoringOpen && !(live.rotationSkipped ?? []).includes(setIndex);
  const lastPlayer = last?.playerId ? playerById.get(last.playerId) : undefined;

  // Who can be credited or named: the players on court, once the positions say who
  // they are; the whole roster otherwise. Whoever the point already names stays
  // listed even after going off, so that can still be seen and corrected.
  const onCourtIds = playersOnCourt(live);
  const liberoId = rotationNow(live)?.libero?.playerId;
  const courtPlayers = onCourtIds ? onCourtIds.flatMap((id) => playerById.get(id) ?? []) : roster;
  const withNamed = (named: Player | undefined) =>
    [...courtPlayers, ...(named && !courtPlayers.includes(named) ? [named] : [])].sort(
      (a, b) => a.number - b.number,
    );
  const scorers = withNamed(lastPlayer);
  const lastLost = lastPointOf(live, 'them');
  const blamable = withNamed(lastLost?.playerId ? playerById.get(lastLost.playerId) : undefined);
  const receptionPoint = receptionRally(live);
  const receivers = withNamed(
    receptionPoint?.reception?.playerId
      ? playerById.get(receptionPoint.reception.playerId)
      : undefined,
  );
  const servePoint = serveRally(live);
  const servedBy = servePoint ? lastServer(live) : undefined;
  const gradingPanel = !!(receptionPoint || servePoint);
  // The running score table: the same stat lines the match will be saved with.
  const scoreRows = toMatch(live).stats.flatMap((stat) => {
    const player = playerById.get(stat.playerId);
    return player ? [{ player, stat }] : [];
  });

  // The panel follows whichever side scored last.
  const lastSide = setPoints(live, setIndex).at(-1)?.team ?? 'us';
  const side = pickedSide?.atPoints === live.points.length ? pickedSide.side : lastSide;
  const opponentError = last?.kind === 'opponentError';

  const tap = (team: 'us' | 'them') => {
    if (!scoringOpen) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addPoint(team);
  };

  const minusOne = (team: 'us' | 'them') => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    removeLastFor(team);
  };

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

  const finish = () => {
    Alert.alert(t('live.finishConfirm'), t('live.finishBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.save'),
        onPress: async () => {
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

  const setBadges = (
    <>
      <Badge label={`${t('live.setsLabel')} ${sets.us}–${sets.them}`} tone="primary" />
      {closedSetScores(live).map((set, index) => (
        <Badge
          key={index}
          label={`${set.us}-${set.them}`}
          tone={set.us > set.them ? 'win' : 'loss'}
        />
      ))}
      {/* Each team's cards so far, as the referee showed them. */}
      {(['us', 'them'] as const).map((side) => {
        const cards = sanctionsOf(live, side);
        return cards.length > 0 ? (
          <View
            key={side}
            accessible
            accessibilityLabel={`${side === 'us' ? t('matches.us') : t('matches.them')}: ${cards
              .map((c) => t(`sanctions.kind.${c.kind}`))
              .join(', ')}`}
            style={styles.teamCards}>
            <Text variant="caption" color="textMuted">
              {side === 'us' ? t('matches.us') : t('matches.them')}
            </Text>
            {cards.map((c) => (
              <SanctionCards key={c.id} kind={c.kind} size={14} />
            ))}
          </View>
        ) : null;
      })}
    </>
  );

  // Sent off but still on court: the substitution can't wait (21.3.2.1, 21.3.3.1).
  const sentOff = sanctionedOff(live);
  const mustLeave = (lineupNow(live) ?? []).flatMap((id) =>
    id && sentOff.has(id) ? (playerById.get(id) ?? []) : [],
  );

  // The pieces of the scoreboard column, so each layout can arrange them.
  const header = (
    <>
      {/* On a short screen the set badges share the header row, so the board fits. */}
      {short ? null : <View style={styles.setsRow}>{setBadges}</View>}

      <SectionHeader
        title={t('live.setN', { n: setIndex + 1 })}
        action={short ? <View style={styles.setsInline}>{setBadges}</View> : undefined}
        hint={
          matchComplete
            ? t('live.matchOver')
            : scoringOpen
              ? `${t('live.tapToScore')} · ${target}`
              : // On its side the close button sits right below: a long hint would push it off.
                pinnedLayout
                ? t('live.setOver')
                : t('live.setOverHint')
        }
      />
    </>
  );

  const board = (
    <View style={styles.board}>
      {(['us', 'them'] as const).map((team) => {
        const value = team === 'us' ? score.us : score.them;
        const label = team === 'us' ? t('matches.us') : t('matches.them');
        return (
          <View key={team} style={styles.side}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('live.pointFor', { team: label })}
              accessibilityState={{ disabled: !scoringOpen }}
              disabled={!scoringOpen}
              onPress={() => tap(team)}
              style={({ pressed }) => [
                styles.tapZone,
                short && styles.tapZoneShort,
                {
                  backgroundColor: team === 'us' ? colors.primary : colors.surfaceAlt,
                  borderColor: team === 'us' ? colors.primary : colors.border,
                },
                !scoringOpen && styles.locked,
                pressed && styles.pressed,
              ]}>
              <Text
                variant="label"
                uppercase
                numberOfLines={1}
                style={{
                  color: team === 'us' ? colors.onPrimary : colors.textSecondary,
                }}>
                {label}
              </Text>
              <Text
                style={[styles.bigScore, { color: team === 'us' ? colors.onPrimary : colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {value}
              </Text>
            </Pressable>

            <MinusOneButton
              team={team}
              accessibilityLabel={t('live.removePointFor', { team: label })}
              disabled={value === 0}
              onPress={() => minusOne(team)}
            />
          </View>
        );
      })}
    </View>
  );

  const mustLeaveBanners = (first: boolean) =>
    mustLeave.map((player, index) => {
      const card = [...sanctionsOf(live, 'us')]
        .reverse()
        .find((c) => c.playerId === player.id && sendsOff(c.kind));
      return (
        <Card
          key={player.id}
          tone="accent"
          style={[styles.callout, first && index === 0 && styles.flushTop]}>
          <Text variant="subheading" accessibilityRole="alert">
            {t('sanctions.mustLeave', {
              number: player.number,
              name: player.name,
              kind: card ? t(`sanctions.kind.${card.kind}`) : '',
            })}
          </Text>
          <Button
            label={t('sanctions.doSubstitution')}
            icon={ArrowLeftRight}
            fullWidth
            onPress={() =>
              router.push({
                pathname: '/match/substitution',
                params: { out: player.id, reason: 'sanction' },
              })
            }
          />
        </Card>
      );
    });

  const rotationPrompt = (first: boolean) =>
    askRotation ? (
      <Card tone="accent" style={[styles.callout, first && styles.flushTop]}>
        <Text variant="subheading">{t('rotation.prompt', { n: setIndex + 1 })}</Text>
        <Text variant="caption" color="textSecondary">
          {t('rotation.promptBody')}
        </Text>
        <View style={styles.promptActions}>
          <Button
            label={t('rotation.notNow')}
            variant="ghost"
            onPress={skipRotation}
            style={styles.flex}
          />
          <Button
            label={t('rotation.setup')}
            icon={RotateCw}
            onPress={() => router.push('/match/rotation-setup')}
            style={styles.flex}
          />
        </View>
      </Card>
    ) : null;

  // Who serves for us, when the positions can say; the one a serve error would be pinned on.
  const serverId = currentServer(live);
  const server = serverId ? playerById.get(serverId) : undefined;
  const servingNow = rotationNow(live)?.serving;
  const servingText = !hasRotation
    ? undefined
    : servingNow === 'them'
      ? t('live.theyServe')
      : server
        ? t('live.serving', { number: server.number, name: server.name })
        : t('live.servingUnknown');

  const courtActions = (
    <View style={styles.courtActions}>
      {servingText ? (
        <Text variant="caption" color="textSecondary" numberOfLines={1} accessibilityLiveRegion="polite">
          {servingText}
        </Text>
      ) : null}
      <View style={styles.actionRow}>
        <Button
          label={t('rotation.short')}
          icon={RotateCw}
          variant="secondary"
          onPress={() => router.push('/match/rotation')}
          style={styles.flex}
        />
        {/* Between sets there is nothing to substitute into: close the set first. */}
        <Button
          label={t('subs.button', {
            used: regularCount(live, setIndex),
            max: MAX_SUBSTITUTIONS,
          })}
          icon={ArrowLeftRight}
          variant="secondary"
          disabled={!scoringOpen}
          onPress={() => router.push('/match/substitution')}
          style={styles.flex}
        />
      </View>
      {/* Two per set each; spent ones are shown as used so the count is never in doubt. */}
      <View style={styles.actionRow}>
        {(['us', 'them'] as const).map((team) => {
          const used = timeoutsUsed(live, team, setIndex);
          return (
            <Button
              key={team}
              label={t('timeout.button', {
                team: team === 'us' ? t('matches.us') : t('matches.them'),
                used,
                max: TIMEOUTS_PER_SET,
              })}
              icon={Timer}
              variant="secondary"
              disabled={!scoringOpen || used >= TIMEOUTS_PER_SET}
              onPress={() => timeout(team)}
              style={styles.flex}
            />
          );
        })}
      </View>
    </View>
  );

  const setDone = (
    <>
      {setComplete ? (
        <Card tone="accent" style={styles.callout}>
          <Text variant="subheading">
            {score.us > score.them
              ? t('live.setWon', { n: setIndex + 1 })
              : t('live.setLost', { n: setIndex + 1 })}
          </Text>
          <Button
            label={t('live.closeSet', {
              n: setIndex + 1,
              score: `${score.us}-${score.them}`,
            })}
            icon={Check}
            fullWidth
            onPress={() => {
              if (Platform.OS !== 'web')
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              closeSet();
            }}
          />
        </Card>
      ) : null}
    </>
  );

  const matchDone = (
    <>
      {matchComplete ? (
        <Card tone="accent" style={styles.callout}>
          <Text variant="subheading">{t('live.matchOver')}</Text>
          <Button label={t('live.finish')} icon={Check} fullWidth onPress={finish} />
        </Card>
      ) : null}
    </>
  );

  // Upright, one column: exactly as it has always been.
  const scoreboard = (
    <>
      {header}
      {board}
      {mustLeaveBanners(false)}
      {askRotation ? rotationPrompt(false) : courtActions}
      {setDone}
      {matchDone}
    </>
  );

  // On its side the scoreboard stays put, so the set's key action takes the row of
  // Rotation and Substitutions instead of stacking below: the column never overflows.
  const pinned = (
    <>
      {header}
      {board}
      {matchComplete ? (
        <Button
          label={t('live.finish')}
          icon={Check}
          size="lg"
          fullWidth
          onPress={finish}
          style={styles.pinnedAction}
        />
      ) : setComplete ? (
        <Button
          label={t('live.closeSet', { n: setIndex + 1, score: `${score.us}-${score.them}` })}
          icon={Check}
          size="lg"
          fullWidth
          onPress={() => {
            if (Platform.OS !== 'web')
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            closeSet();
          }}
          style={styles.pinnedAction}
        />
      ) : (
        courtActions
      )}
    </>
  );

  // The panel starts its column flush — unless, on its side, banners come first above it.
  const panelFirst = wide && !(pinnedLayout && (mustLeave.length > 0 || askRotation));

  const panel = (
    <>
      {/* Their serve in the rally just played: how we received it, and who. */}
      {receptionPoint ? (
        <ReceptionPanel
          point={receptionPoint}
          players={receivers}
          liberoId={liberoId}
          onGrade={(reception) => gradeReception(receptionPoint.id, reception)}
          style={[styles.section, panelFirst && styles.flushTop]}
        />
      ) : null}

      {/* Our serve in the rally just played: how it went, if the scorer cares to say. */}
      {servePoint ? (
        <ServePanel
          point={servePoint}
          server={servedBy ? playerById.get(servedBy) : undefined}
          onGrade={(evaluation) => gradeServe(servePoint.id, evaluation)}
          style={[styles.section, panelFirst && styles.flushTop]}
        />
      ) : null}

      {gradingPanel && Platform.OS === 'web' ? (
        <Text variant="caption" color="textMuted" style={styles.keysHint}>
          {t('live.keys')}
        </Text>
      ) : null}

      <View style={[styles.section, panelFirst && !gradingPanel && styles.flushTop]}>
        <SegmentedControl<'us' | 'them'>
          accessibilityLabel={t('live.whoScored')}
          value={side}
          onChange={(next) => setPickedSide({ side: next, atPoints: live.points.length })}
          options={[
            { value: 'us', label: t('live.panel.ours') },
            { value: 'them', label: t('live.panel.theirs') },
          ]}
        />
      </View>

      {side === 'them' ? (
        <View style={styles.panelBody}>
          <SectionHeader title={t('live.whyLost')} />
          <LostPointPanel
            point={lastLost}
            players={blamable}
            liberoId={liberoId}
            server={lastServer(live)}
            onExplain={explainLastLost}
          />
        </View>
      ) : (
        <View style={styles.panelBody}>
          <SectionHeader title={t('live.whoScored')} />

          <Card tone="flat" style={styles.attribution}>
            {/* Five ways to score don't fit one segmented row on a phone: chips wrap instead. */}
            <ChoiceChips<PlayerPointKind>
              accessibilityLabel={t('live.whoScored')}
              value={kind}
              onChange={setKind}
              options={[
                { value: 'kill', label: t('live.kind.kill') },
                { value: 'tip', label: t('live.kind.tip') },
                { value: 'blockOut', label: t('live.kind.blockOut') },
                { value: 'ace', label: t('live.kind.ace') },
                { value: 'block', label: t('live.kind.block') },
              ]}
            />

            <Text
              variant="caption"
              color={lastPlayer || opponentError ? 'primaryTint' : 'textMuted'}>
              {!last
                ? t('live.noPointsYet')
                : opponentError
                  ? t('live.attributed', { name: t('live.kind.opponentError') })
                  : lastPlayer
                    ? t('live.attributed', {
                        name: `#${lastPlayer.number} ${lastPlayer.name} · ${t(`live.kind.${last.kind ?? 'kill'}`)}`,
                      })
                    : t('live.unattributed')}
            </Text>

            {scorers.length === 0 ? (
              <Text variant="body" color="textMuted">
                {t('live.needRoster')}
              </Text>
            ) : (
              <PlayerChips
                players={scorers}
                selectedId={last?.playerId}
                liberoId={liberoId}
                disabled={!last}
                onPress={(player) => attributeLast(player.id, kind)}
              />
            )}

            {/* Points the opponent gave away belong to nobody on our side. */}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: opponentError }}
              accessibilityLabel={t('live.opponentError')}
              accessibilityHint={t('stat.help.opponentErrors')}
              disabled={!last}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync();
                markOpponentError();
              }}
              style={({ pressed }) => [
                styles.chip,
                styles.opponentError,
                {
                  backgroundColor: opponentError ? colors.primary : colors.surfaceAlt,
                  borderColor: opponentError ? colors.primary : colors.border,
                },
                !last && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Gift
                size={IconSize.md}
                color={opponentError ? colors.onPrimary : colors.textSecondary}
              />
              <Text
                variant="label"
                numberOfLines={1}
                style={{
                  color: opponentError ? colors.onPrimary : colors.textSecondary,
                }}>
                {t('live.opponentError')}
              </Text>
            </Pressable>
          </Card>
        </View>
      )}

      {/* While scoring, just the numbers: the explanations are on the setup screen. */}
      <ScoreTable rows={scoreRows} notes={false} style={styles.section} />

      {!matchComplete ? (
        <Button
          label={t('live.finish')}
          variant="secondary"
          fullWidth
          onPress={finish}
          style={styles.section}
        />
      ) : null}
    </>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: live.opponent,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon={RectangleVertical}
                tone="primary"
                accessibilityLabel={t('sanctions.button')}
                onPress={() => router.push('/match/sanction')}
              />
              <IconButton
                icon={Trash2}
                tone="danger"
                accessibilityLabel={t('live.discard')}
                onPress={confirmDiscard}
              />
            </View>
          ),
        }}
      />
      {pinnedLayout ? (
        // On its side: the scoreboard stays put on the left while the rest scrolls on the
        // right. The left column only scrolls if it can't fit at all (a very large text size).
        <Screen edges={{ top: false, bottom: true }} wide scroll={false}>
          <View style={styles.split}>
            <ScrollView
              style={styles.flex}
              alwaysBounceVertical={false}
              showsVerticalScrollIndicator={false}>
              {pinned}
            </ScrollView>
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollingColumn}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {mustLeaveBanners(true)}
              {rotationPrompt(mustLeave.length === 0)}
              {panel}
            </ScrollView>
          </View>
        </Screen>
      ) : (
        <Screen edges={{ top: false, bottom: true }} wide>
          <Columns start={scoreboard} end={panel} />
        </Screen>
      )}
    </>
  );
}

/**
 * Takes one point off a side in the current set — the fix for a mis-tap on
 * that side specifically. Tinted to match the side it corrects.
 */
function MinusOneButton({
  team,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  team: 'us' | 'them';
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const tone =
    team === 'us'
      ? {
          bg: colors.primarySoft,
          fg: colors.primaryTint,
          border: colors.primary,
        }
      : { bg: colors.surface, fg: colors.text, border: colors.borderStrong };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.minus,
        { backgroundColor: tone.bg, borderColor: tone.border },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Minus size={IconSize.md} color={tone.fg} strokeWidth={3} />
      <Text style={[styles.minusText, { color: tone.fg }]}>1</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  split: { flex: 1, flexDirection: 'row', gap: Spacing.xl },
  scrollingColumn: { paddingBottom: Spacing.xl },
  pinnedAction: { marginTop: Spacing.lg },
  teamCards: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  setsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  setsInline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: Spacing.xs,
    flexShrink: 1,
  },
  board: { flexDirection: 'row', gap: Spacing.md },
  side: { flex: 1, gap: Spacing.sm },
  tapZone: {
    minHeight: 172,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  tapZoneShort: { minHeight: 120 },
  bigScore: {
    fontFamily: Fonts.display,
    fontSize: 76,
    lineHeight: 82,
    fontVariant: ['tabular-nums'],
  },
  minus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: TouchTarget + 8,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  minusText: {
    fontFamily: Fonts.display,
    fontSize: 22,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  // The side stays readable, but clearly no longer takes taps.
  locked: { opacity: 0.55 },
  callout: { marginTop: Spacing.lg, gap: Spacing.md },
  promptActions: { flexDirection: 'row', gap: Spacing.sm },
  courtActions: { gap: Spacing.sm, marginTop: Spacing.lg },
  actionRow: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  section: { marginTop: Spacing.xl },
  keysHint: { marginTop: Spacing.sm },
  // The second column starts level with the first.
  flushTop: { marginTop: 0 },
  attribution: { gap: Spacing.md },
  panelBody: { marginTop: Spacing.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.sm,
    paddingRight: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  opponentError: { justifyContent: 'center', paddingHorizontal: Spacing.md },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
