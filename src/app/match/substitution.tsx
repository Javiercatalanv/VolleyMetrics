import * as Haptics from 'expo-haptics';
import { Redirect, Stack, useRouter } from 'expo-router';
import { ArrowLeftRight, ArrowRight, RotateCw, Undo2 } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Court } from '@/components/court';
import { Jersey } from '@/components/jersey';
import { DesktopSubstitution } from '@/components/desktop/forms/substitution';
import { DButton, EmptyPane } from '@/components/desktop/ui';
import { Button } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Card, Divider, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop, useWideLayout } from '@/constants/layout';
import { Fonts, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useSubstitution } from '@/hooks/forms/use-substitution';
import { useTranslation } from '@/i18n';
import { currentSetIndex } from '@/lib/live';
import { anchorIndex, rotationNow, type RotationState } from '@/lib/rotation';
import { MAX_SUBSTITUTIONS } from '@/lib/substitutions';
import { useLiveStore } from '@/store/useLiveStore';
import type { LiveMatch } from '@/types';

/**
 * One of our substitutions, checked against the official rules as it's made:
 * pick who comes off on the court, then who comes on from the bench. Anyone who
 * can't come on stays listed, with the reason.
 */
export default function SubstitutionScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const desktop = useDesktop();

  const live = useLiveStore((s) => s.live);
  if (!live) return <Redirect href="/matches" />;

  const setIndex = currentSetIndex(live);
  const title = <Stack.Screen options={{ title: t('subs.title', { n: setIndex + 1 }) }} />;
  const now = rotationNow(live);

  if (!now) {
    if (desktop) {
      return (
        <>
          {title}
          <EmptyPane
            title={t('subs.needLineup')}
            body={t('subs.needLineupBody')}
            action={
              <DButton
                label={t('rotation.setup')}
                icon={RotateCw}
                variant="primary"
                onPress={() => router.replace('/match/rotation-setup')}
              />
            }
          />
        </>
      );
    }
    return (
      <>
        {title}
        <Screen edges={{ top: false, bottom: true }}>
          <EmptyState
            icon={ArrowLeftRight}
            title={t('subs.needLineup')}
            body={t('subs.needLineupBody')}
            actionLabel={t('rotation.setup')}
            onAction={() => router.replace('/match/rotation-setup')}
          />
        </Screen>
      </>
    );
  }

  return desktop ? <DesktopSubstitution live={live} now={now} /> : <PhoneSubstitution live={live} now={now} />;
}

function PhoneSubstitution({ live, now }: { live: LiveMatch; now: RotationState }) {
  const colors = useColors();
  const { t } = useTranslation();
  const wide = useWideLayout();
  const title = <Stack.Screen options={{ title: t('subs.title', { n: currentSetIndex(live) + 1 }) }} />;
  const {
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
    setInjury,
    pickOut,
    pickIn,
    numberOf,
    reason,
    scoreAt,
    confirm,
    undoLast,
  } = useSubstitution(live, now);
  const select = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync();
  };

  // On its side the phone shows the court and the choice side by side.
  const court = (
    <>
      <Card tone="flat" style={styles.counter}>
        <View style={styles.flex}>
          <Text variant="label" color="textMuted" uppercase>
            {t('subs.used')}
          </Text>
          <Text variant="caption" color="textMuted">
            {used < MAX_SUBSTITUTIONS
              ? t('subs.left', { count: MAX_SUBSTITUTIONS - used })
              : t('subs.noneLeft')}
            {exceptionalCount > 0
              ? ` · ${t('subs.exceptionalCount', { count: exceptionalCount })}`
              : ''}
          </Text>
        </View>
        <Text
          style={[styles.count, { color: used >= MAX_SUBSTITUTIONS ? colors.loss : colors.text }]}
          accessibilityLabel={`${used} / ${MAX_SUBSTITUTIONS}`}>
          {used}/{MAX_SUBSTITUTIONS}
        </Text>
      </Card>

      <View style={styles.section}>
        <SectionHeader title={t('subs.whoOff')} />
        <Court
          selected={liberoPicked ? now.libero!.index : outId ? lineup.indexOf(outId) : null}
          onPressSlot={(index) => {
            select();
            pickOut(index);
          }}
          slotLabel={(index) => {
            const player = shown[index] ? playerById.get(shown[index]!) : undefined;
            return player ? `${player.number} ${player.name}` : t('rotation.empty');
          }}
          renderSlot={(index) => {
            const id = shown[index];
            const player = id ? playerById.get(id) : undefined;
            if (!id || !player) {
              return (
                <Text variant="caption" color="textMuted">
                  —
                </Text>
              );
            }
            const pair = pairs.get(id);
            const isLibero = now.libero?.index === index;
            return (
              <>
                <Jersey
                  number={player.number}
                  size={34}
                  tone={
                    id === outId || (isLibero && liberoPicked)
                      ? 'primary'
                      : isLibero
                        ? 'accent'
                        : 'default'
                  }
                />
                <Text variant="caption" numberOfLines={1} style={styles.name}>
                  {player.name.split(' ')[0]}
                </Text>
                {isLibero ? (
                  <Text variant="caption" color="accentTint" numberOfLines={1}>
                    {t('rotation.liberoTag', { number: numberOf(now.libero!.replacing) })}
                  </Text>
                ) : /* Who a substitute is tied to: the only one who can replace them. */
                pair?.role === 'substitute' && !pair.done ? (
                  <Text variant="caption" color="primaryTint" numberOfLines={1}>
                    {t('subs.for', { number: numberOf(pair.partner) })}
                  </Text>
                ) : null}
              </>
            );
          }}
        />
        {lineup.some((slot) => slot === null) ? (
          <Text variant="caption" color="textMuted" style={styles.note}>
            {t('subs.incomplete')}
          </Text>
        ) : null}
      </View>

      {forced && outPlayer ? (
        <Card tone="accent" style={[styles.section, styles.message]}>
          <Text variant="bodyStrong" accessibilityRole="alert">
            {t('subs.sentOff', {
              number: outPlayer.number,
              kind: sentOffCard ? t(`sanctions.kind.${sentOffCard.kind}`) : '',
            })}
          </Text>
        </Card>
      ) : (
        <Card tone="flat" style={[styles.section, styles.injury]}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{t('subs.injury')}</Text>
          </View>
          <Switch
            value={injury}
            onValueChange={setInjury}
            accessibilityLabel={t('subs.injury')}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            thumbColor={colors.surface}
          />
        </Card>
      )}
    </>
  );

  const choice = (
    <>
      {liberoPicked ? (
        <Card tone="flat" style={[styles.section, styles.message]}>
          <Text variant="bodyStrong" accessibilityRole="alert">
            {t('subs.liberoSlot', { number: numberOf(now.libero!.replacing) })}
          </Text>
        </Card>
      ) : null}

      {options && outPlayer ? (
        <View style={styles.section}>
          <SectionHeader title={t('subs.whoOn')} />

          {options.blocked && !options.exceptional ? (
            <Card tone="flat" style={styles.message}>
              <Text variant="bodyStrong" accessibilityRole="alert">
                {reason(options.blocked.reason, options.blocked.playerId)}
              </Text>
              {!injury && !forced && options.blocked.reason !== 'needsRally' ? (
                <Text variant="caption" color="textMuted">
                  {t('subs.injuryHint')}
                </Text>
              ) : null}
            </Card>
          ) : null}

          {options.exceptional ? (
            <Card tone="accent" style={styles.message}>
              <Text variant="caption" accessibilityRole="alert">
                {t('subs.exceptionalNote', { max: MAX_SUBSTITUTIONS, number: outPlayer.number })}
              </Text>
            </Card>
          ) : null}

          {noneAtAll ? (
            <Card tone="flat" style={styles.message}>
              <Text variant="bodyStrong" accessibilityRole="alert">
                {t('subs.incompleteTeam')}
              </Text>
            </Card>
          ) : null}

          {candidates.length === 0 ? (
            <Text variant="body" color="textMuted">
              {t('subs.noBench')}
            </Text>
          ) : (
            <Card tone="flat" padded={false}>
              {candidates.map(({ player, verdict }, index) => {
                const selected = chosen?.player.id === player.id;
                // When one message above already says why nobody can come on, rows don't repeat it.
                const why =
                  !verdict.ok && (!options.blocked || options.exceptional)
                    ? reason(verdict.reason, verdict.playerId)
                    : undefined;
                return (
                  <View key={player.id}>
                    {index > 0 ? <Divider /> : null}
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected, disabled: !verdict.ok }}
                      accessibilityLabel={[`${player.number} ${player.name}`, why]
                        .filter(Boolean)
                        .join('. ')}
                      disabled={!verdict.ok}
                      onPress={() => {
                        select();
                        pickIn(player.id);
                      }}
                      style={({ pressed }) => [
                        styles.candidate,
                        selected && { backgroundColor: colors.primarySoft },
                        !verdict.ok && styles.disabled,
                        pressed && styles.pressed,
                      ]}>
                      <Jersey
                        number={player.number}
                        size={34}
                        tone={selected ? 'primary' : 'default'}
                      />
                      <View style={styles.flex}>
                        <Text variant="subheading" numberOfLines={1}>
                          {player.name}
                        </Text>
                        {why ? (
                          <Text variant="caption" color="textMuted" numberOfLines={1}>
                            {why}
                          </Text>
                        ) : null}
                      </View>
                      {verdict.ok && verdict.exceptional ? (
                        <Badge label={t('subs.exceptional')} tone="accent" />
                      ) : null}
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          )}

          <Button
            label={
              chosen
                ? t('subs.confirm', { out: outPlayer.number, in: chosen.player.number })
                : t('subs.whoOn')
            }
            icon={ArrowLeftRight}
            size="lg"
            fullWidth
            disabled={!chosen}
            onPress={confirm}
            style={styles.confirm}
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('subs.history')} />
        {history.length === 0 ? (
          <Text variant="caption" color="textMuted">
            {t('subs.historyEmpty')}
          </Text>
        ) : (
          <Card tone="flat" padded={false}>
            {history.map((s, index) => {
              const out = playerById.get(s.out);
              const into = playerById.get(s.in);
              return (
                <View key={s.id}>
                  {index > 0 ? <Divider /> : null}
                  <View
                    accessible
                    accessibilityLabel={`${scoreAt(anchorIndex(points, s.afterPointId, s.afterCount))}: ${t(
                      'subs.done',
                      { out: numberOf(s.out), in: numberOf(s.in) },
                    )}${s.exceptional ? `, ${t('subs.exceptional')}` : ''}`}
                    style={styles.logRow}>
                    <Jersey number={out?.number ?? 0} size={28} />
                    <ArrowRight size={IconSize.sm} color={colors.textMuted} />
                    <Jersey number={into?.number ?? 0} size={28} tone="primary" />
                    <Text
                      variant="label"
                      color="textSecondary"
                      numberOfLines={1}
                      style={styles.flex}>
                      {out?.name.split(' ')[0]} → {into?.name.split(' ')[0]}
                    </Text>
                    {s.exceptional ? <Badge label={t('subs.exceptional')} tone="accent" /> : null}
                    <Text variant="label" color="textMuted" style={styles.tabular}>
                      {scoreAt(anchorIndex(points, s.afterPointId, s.afterCount))}
                    </Text>
                  </View>
                </View>
              );
            })}
          </Card>
        )}
        {history.length > 0 ? (
          <Button
            label={t('subs.undoLast')}
            icon={Undo2}
            variant="ghost"
            fullWidth
            onPress={undoLast}
            style={styles.undo}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('subs.rules')} />
        <Text variant="caption" color="textMuted">
          {t('subs.rulesBody', { max: MAX_SUBSTITUTIONS })}
        </Text>
      </View>
    </>
  );

  return (
    <>
      {title}
      <Screen edges={{ top: false, bottom: true }} wide>
        <Columns
          start={court}
          // Level with the first column, which has no section gap above it.
          end={<View style={wide && styles.flushTop}>{choice}</View>}
        />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { marginTop: Spacing.xl },
  flushTop: { marginTop: Spacing.sm - Spacing.xl },
  counter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  count: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 36, fontVariant: ['tabular-nums'] },
  name: { maxWidth: '100%' },
  note: { marginTop: Spacing.sm },
  injury: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  message: { gap: Spacing.xs, marginBottom: Spacing.md },
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  confirm: { marginTop: Spacing.lg },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  undo: { marginTop: Spacing.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
