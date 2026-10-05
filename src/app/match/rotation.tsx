import { Redirect, Stack, useRouter } from 'expo-router';
import { RotateCw, Volleyball } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Court } from '@/components/court';
import { Jersey } from '@/components/jersey';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useShortScreen, useWideLayout } from '@/constants/layout';
import { Fonts, IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { currentScore, currentSetIndex } from '@/lib/live';
import { onCourt, rotationBaseFor, rotationState, type Side } from '@/lib/rotation';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';

/** Both teams' current rotation, replayed from the set's positions after every point. */
export default function RotationScreen() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();

  const live = useLiveStore((s) => s.live);
  const players = useTeamStore((s) => s.players);
  const wide = useWideLayout();
  const short = useShortScreen();
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  if (!live) return <Redirect href="/matches" />;

  const setIndex = currentSetIndex(live);
  const base = rotationBaseFor(live, setIndex);
  const state = base ? rotationState(live, base) : null;
  const score = currentScore(live);
  const teamName = (side: Side) => (side === 'us' ? t('matches.us') : t('matches.them'));
  const setup = () => router.push('/match/rotation-setup');

  const title = <Stack.Screen options={{ title: t('rotation.setTitle', { n: setIndex + 1 }) }} />;

  if (!state) {
    return (
      <>
        {title}
        <Screen edges={{ top: false, bottom: true }}>
          <EmptyState
            icon={RotateCw}
            title={t('rotation.none')}
            body={t('rotation.noneBody')}
            actionLabel={t('rotation.setup')}
            onAction={setup}
          />
        </Screen>
      </>
    );
  }

  const ours = onCourt(state);
  const numberOf = (id: string) => playerById.get(id)?.number ?? '?';
  // A chosen player serving keeps the Libero off until the serve is lost (19.3.1.3).
  const server = state.us[0];
  const liberoWaiting =
    !state.libero && state.serving === 'us' && !!server && !!state.liberoFor?.includes(server);

  // What each team's positions show, whichever way the courts are laid out.
  const ourSlots = {
    highlight: state.serving === 'us' ? 0 : undefined,
    slotLabel: (index: number) => {
      const player = ours[index] ? playerById.get(ours[index]!) : undefined;
      if (!player) return t('rotation.empty');
      return state.libero?.index === index
        ? `${player.number} ${player.name}, ${t('rotation.liberoTag', { number: numberOf(state.libero.replacing) })}`
        : `${player.number} ${player.name}`;
    },
    renderSlot: (index: number) => {
      const player = ours[index] ? playerById.get(ours[index]!) : undefined;
      const isLibero = state.libero?.index === index;
      if (!player) {
        return (
          <Text variant="caption" color="textMuted">
            —
          </Text>
        );
      }
      return (
        <>
          <Jersey
            number={player.number}
            size={38}
            tone={isLibero ? 'accent' : state.serving === 'us' && index === 0 ? 'primary' : 'default'}
          />
          <Text variant="caption" numberOfLines={1} style={styles.name}>
            {player.name.split(' ')[0]}
          </Text>
          {isLibero ? (
            <Text variant="caption" color="accentTint" numberOfLines={1}>
              {t('rotation.liberoTag', { number: numberOf(state.libero!.replacing) })}
            </Text>
          ) : null}
        </>
      );
    },
  };
  const theirSlots = {
    highlight: state.serving === 'them' ? 0 : undefined,
    slotLabel: (index: number) => state.them[index] ?? t('rotation.empty'),
    renderSlot: (index: number) => (
      <Text style={[styles.oppNumber, { color: state.them[index] ? colors.text : colors.textMuted }]}>
        {state.them[index] ?? '—'}
      </Text>
    ),
  };

  const header = (side: Side) => (
    <View style={styles.teamHeader}>
      <Text variant="heading" style={styles.flex}>
        {teamName(side)}{' '}
        <Text variant="heading" color="textMuted" style={styles.tabular}>
          {side === 'us' ? score.us : score.them}
        </Text>
      </Text>
      {state.serving === side ? (
        <View style={styles.serving}>
          <Volleyball size={IconSize.sm} color={colors.primaryTint} strokeWidth={2.2} />
          <Badge label={t('rotation.servingNow', { team: teamName(side) })} tone="primary" />
        </View>
      ) : null}
      <Text variant="caption" color="textMuted">
        {t('rotation.rotated', { count: state.rotations[side] })}
      </Text>
    </View>
  );

  return (
    <>
      {title}
      <Screen edges={{ top: false, bottom: true }} wide>
        {/* Serving and the score up top: that is what decides the next rotation.
            On a short screen the team headers already say it, and the courts need the room. */}
        {short ? null : (
          <Card tone="accent" style={styles.summary}>
            <Text variant="subheading">{t('rotation.servingNow', { team: teamName(state.serving) })}</Text>
            <Text style={[styles.score, { color: colors.text }]}>
              {score.us}–{score.them}
            </Text>
          </Card>
        )}

        {liberoWaiting ? (
          <Card tone="flat" style={styles.hint}>
            <Text variant="caption" color="textSecondary">
              {t('rotation.liberoWaiting', { number: numberOf(server!) })}
            </Text>
          </Card>
        ) : null}

        {wide ? (
          // On its side the phone has room for both courts at once, each seen from its own team.
          <View style={[styles.section, styles.sideBySide]}>
            <View style={styles.flex}>
              {header('us')}
              <Court {...ourSlots} />
            </View>
            <View style={styles.flex}>
              {header('them')}
              <Court {...theirSlots} />
            </View>
          </View>
        ) : (
          // One full court: us on the far half facing down, the net, them facing up.
          <View style={styles.section}>
            {header('us')}
            <Court {...ourSlots} facing="down" style={styles.farHalf} />
            <Court {...theirSlots} net={false} style={styles.nearHalf} />
            {/* Below its own court, so nothing sits between the two halves and the net. */}
            <View style={styles.bottomHeader}>{header('them')}</View>
          </View>
        )}

        <Button
          label={t('rotation.change')}
          icon={RotateCw}
          variant="secondary"
          fullWidth
          onPress={setup}
          style={styles.section}
        />

        <View style={styles.section}>
          <SectionHeader title={t('rotation.rules')} />
          <Text variant="caption" color="textMuted">
            {t('rotation.howItWorks')}
          </Text>
          <Text variant="caption" color="textMuted" style={styles.note}>
            {t('rotation.liberoNote')}
          </Text>
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { marginTop: Spacing.xl },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  score: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 36, fontVariant: ['tabular-nums'] },
  teamHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm },
  bottomHeader: { marginTop: Spacing.sm },
  sideBySide: { flexDirection: 'row', gap: Spacing.xl },
  // The two halves meet at the net as one court: square corners where they join.
  farHalf: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  nearHalf: { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderTopWidth: 0 },
  serving: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { maxWidth: '100%' },
  oppNumber: { fontFamily: Fonts.display, fontSize: 28, lineHeight: 32, fontVariant: ['tabular-nums'] },
  tabular: { fontVariant: ['tabular-nums'] },
  note: { marginTop: Spacing.sm },
  hint: { marginTop: Spacing.md },
});
