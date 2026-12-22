import * as Haptics from 'expo-haptics';
import { Redirect, Stack } from 'expo-router';
import { Undo2 } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { PlayerChips } from '@/components/player-chips';
import { SanctionCards } from '@/components/sanction-cards';
import { DesktopSanction } from '@/components/desktop/forms/sanction';
import { Button } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { ChoiceChips, SegmentedControl, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, Divider, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { CHOICES, MEMBERS, useSanction } from '@/hooks/forms/use-sanction';
import { useTranslation } from '@/i18n';
import { currentSetIsComplete, isMatchComplete } from '@/lib/live';
import { isDelay, nextDelay } from '@/lib/sanctions';
import { useLiveStore } from '@/store/useLiveStore';
import type { LiveMatch, SanctionKind, SanctionedMember } from '@/types';

/** A card shown in the current set, to us or to them, with what it brings (FIVB 16, 21). */
export default function SanctionScreen() {
  const live = useLiveStore((s) => s.live);
  const desktop = useDesktop();
  if (!live) return <Redirect href="/matches" />;
  return desktop ? <DesktopSanction live={live} /> : <PhoneSanction live={live} />;
}

function PhoneSanction({ live }: { live: LiveMatch }) {
  const colors = useColors();
  const { t } = useTranslation();
  const {
    setIndex,
    roster,
    open,
    team,
    setTeam,
    choice,
    setChoice,
    kind,
    yellowUsed,
    effect,
    member,
    setMember,
    playerId,
    togglePlayer,
    number,
    setNumber,
    needsPlayer,
    record,
    ready,
    confirm,
    history,
    who,
    teamName,
    undoLast,
  } = useSanction(live);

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
          onChange={setTeam}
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
            onChange={setMember}
            options={MEMBERS.map((m) => ({ value: m, label: t(`sanctions.member.${m}`) }))}
          />
          {member === 'player' ? (
            <View style={styles.who}>
              {team === 'us' ? (
                <PlayerChips
                  players={roster}
                  selectedId={playerId}
                  onPress={(player) => togglePlayer(player.id)}
                />
              ) : (
                <TextField
                  label={t('sanctions.theirNumber')}
                  value={number}
                  onChangeText={setNumber}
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
            onPress={undoLast}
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
