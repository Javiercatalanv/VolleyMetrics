import { Redirect, Stack, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Court } from '@/components/court';
import { Jersey } from '@/components/jersey';
import { Button } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { ChoiceChips, Field, MultiChoiceChips, SegmentedControl } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { Fonts, FontSize, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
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

const NO_LIBERO = 'none';

export default function RotationSetupScreen() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();

  const live = useLiveStore((s) => s.live);
  const setRotation = useLiveStore((s) => s.setRotation);
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  const setIndex = live ? currentSetIndex(live) : 0;

  // Once points are played, who serves is a fact, not a choice.
  const knownServer = live ? servingFromPoints(live, setIndex) : undefined;
  const [pickedServer, setPickedServer] = useState<Side>(
    () => (live && suggestedFirstServer(live, setIndex)) ?? 'us',
  );
  const serving = knownServer ?? pickedServer;

  const [us, setUs] = useState<Lineup<string>>(() =>
    live ? startingPoint(live, setIndex).us : emptyLineup(),
  );
  const [them, setThem] = useState<Lineup<string>>(() =>
    live ? startingPoint(live, setIndex).them : emptyLineup(),
  );
  // Untouched (undefined), they follow the line-up: the roster's Libero, on for its middle blockers.
  const [pickedLibero, setPickedLibero] = useState<string | null | undefined>(() =>
    live ? startingPoint(live, setIndex).libero : undefined,
  );
  const [pickedLiberoFor, setPickedLiberoFor] = useState<string[] | undefined>(() =>
    live ? startingPoint(live, setIndex).liberoFor : undefined,
  );
  const [selected, setSelected] = useState<number | null>(0);
  const [error, setError] = useState<string>();

  const categoryId = live?.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  if (!live) return <Redirect href="/matches" />;

  const teamName = (side: Side) => (side === 'us' ? t('matches.us') : t('matches.them'));

  // The Libero is never one of the six (7.3.3): anyone placed on court can't be it.
  const inLineup = us.filter((id): id is string => id !== null);
  const benchPlayers = roster.filter((p) => !inLineup.includes(p.id));
  const autoLibero = benchPlayers.find((p) => p.positions[0] === 'libero')?.id ?? null;
  const libero =
    pickedLibero === undefined ? autoLibero : pickedLibero && !inLineup.includes(pickedLibero) ? pickedLibero : null;
  const middles = inLineup.filter((id) => playerById.get(id)?.positions[0] === 'middle');
  const liberoFor = (pickedLiberoFor ?? middles).filter((id) => inLineup.includes(id));

  /** Puts a player in the selected position; if they stood elsewhere, the two swap. */
  const place = (playerId: string) => {
    if (selected === null) return;
    const next = [...us];
    const from = next.indexOf(playerId);
    if (from >= 0) next[from] = next[selected];
    next[selected] = playerId;
    setUs(next);
    setError(undefined);
    // Move on to the next empty position, so a full lineup is six quick taps.
    const nextEmpty = next.findIndex((slot) => slot === null);
    setSelected(nextEmpty >= 0 ? nextEmpty : null);
  };

  const clear = (index: number) =>
    setUs((prev) => prev.map((slot, i) => (i === index ? null : slot)));

  const save = () => {
    const cleanThem = them.map((n) => (n && n.trim() ? n.trim() : null));
    if (!hasAnyone(us) && !hasAnyone(cleanThem)) {
      setError(t('rotation.errorEmpty'));
      return;
    }
    if (libero && liberoFor.length === 0) {
      setError(t('rotation.errorLiberoFor'));
      return;
    }
    setRotation({ serving, us, them: cleanThem, libero: libero ?? undefined, liberoFor });
    router.back();
  };

  // On its side the phone shows our positions next to the rest of the form.
  const ours = (
    <View style={styles.stack}>
      {knownServer ? (
        <Card tone="flat" style={styles.note}>
          <Text variant="bodyStrong">
            {t('rotation.servingKnown', { team: teamName(knownServer) })}
          </Text>
          <Text variant="caption" color="textMuted">
            {t('rotation.midSet')}
          </Text>
        </Card>
      ) : (
        <Field label={t('rotation.whoServes')}>
          <SegmentedControl<Side>
            accessibilityLabel={t('rotation.whoServes')}
            value={pickedServer}
            onChange={setPickedServer}
            options={[
              { value: 'us', label: t('matches.us') },
              { value: 'them', label: t('matches.them') },
            ]}
          />
        </Field>
      )}

      <View>
        <SectionHeader title={t('rotation.ourLineup')} />
        <Court
          selected={selected}
          highlight={serving === 'us' ? 0 : undefined}
          onPressSlot={(index) => setSelected(index)}
          slotLabel={(index) => {
            const player = us[index] ? playerById.get(us[index]!) : undefined;
            return player ? `${player.number} ${player.name}` : t('rotation.empty');
          }}
          renderSlot={(index) => {
            const player = us[index] ? playerById.get(us[index]!) : undefined;
            if (!player) {
              return (
                <Text variant="caption" color="textMuted">
                  {t('rotation.empty')}
                </Text>
              );
            }
            return (
              <>
                <Jersey number={player.number} size={34} />
                <Text variant="caption" numberOfLines={1} style={styles.name}>
                  {player.name.split(' ')[0]}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('rotation.clear')}
                  hitSlop={10}
                  onPress={() => clear(index)}
                  style={styles.clear}>
                  <X size={IconSize.sm - 2} color={colors.textMuted} strokeWidth={2.5} />
                </Pressable>
              </>
            );
          }}
        />

        {/* The roster to place from: a tick shows where someone already stands. */}
        <View style={styles.chips}>
          {roster.map((player) => {
            const at = us.indexOf(player.id);
            return (
              <Pressable
                key={player.id}
                accessibilityRole="button"
                accessibilityLabel={`${player.number} ${player.name}${
                  at >= 0 ? `, ${t('rotation.position', { n: at + 1 })}` : ''
                }`}
                disabled={selected === null}
                onPress={() => place(player.id)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: at >= 0 ? colors.primarySoft : colors.surfaceAlt,
                    borderColor: at >= 0 ? colors.primary : colors.border,
                  },
                  selected === null && styles.disabled,
                  pressed && styles.pressed,
                ]}>
                <Jersey number={player.number} size={26} tone={at >= 0 ? 'primary' : 'default'} />
                <Text variant="label" numberOfLines={1} color="textSecondary">
                  {player.name.split(' ')[0]}
                  {at >= 0 ? ` · ${t('rotation.inPosition', { n: at + 1 })}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  const rest = (
    <View style={styles.stack}>
      <View>
        <SectionHeader title={t('rotation.libero')} />
        <ChoiceChips
          accessibilityLabel={t('rotation.libero')}
          value={libero ?? NO_LIBERO}
          onChange={(value) => {
            setPickedLibero(value === NO_LIBERO ? null : value);
            setError(undefined);
          }}
          options={[
            { value: NO_LIBERO, label: t('rotation.liberoNone') },
            ...benchPlayers.map((p) => ({ value: p.id, label: `#${p.number} ${p.name.split(' ')[0]}` })),
          ]}
        />
        {libero && inLineup.length > 0 ? (
          <View style={styles.liberoFor}>
            <Field label={t('rotation.liberoFor')}>
              <MultiChoiceChips
                accessibilityLabel={t('rotation.liberoFor')}
                values={liberoFor}
                onChange={(values) => {
                  setPickedLiberoFor(values);
                  setError(undefined);
                }}
                options={inLineup.flatMap((id) => {
                  const player = playerById.get(id);
                  return player
                    ? [{ value: id, label: `#${player.number} ${player.name.split(' ')[0]}` }]
                    : [];
                })}
              />
            </Field>
          </View>
        ) : null}
      </View>

      <View>
        <SectionHeader title={t('rotation.theirLineup')} />
        <Court
          highlight={serving === 'them' ? 0 : undefined}
          renderSlot={(index) => (
            <TextInput
              value={them[index] ?? ''}
              onChangeText={(value) =>
                setThem((prev) =>
                  prev.map((slot, i) => (i === index ? value.replace(/\D/g, '') || null : slot)),
                )
              }
              keyboardType="number-pad"
              maxLength={2}
              placeholder="—"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={`${t('matches.them')} — ${t('rotation.position', { n: index + 1 })}`}
              style={[
                styles.numberInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
              ]}
            />
          )}
        />
      </View>

      {error ? (
        <Text variant="caption" color="dangerTint" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Button label={t('common.save')} size="lg" fullWidth onPress={save} />
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('rotation.setTitle', { n: setIndex + 1 }) }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <Screen edges={{ top: false, bottom: true }} wide>
          <View style={styles.form}>
            <Columns start={ours} end={rest} />
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
  stack: { gap: Spacing.xl },
  note: { gap: Spacing.xs },
  name: { maxWidth: '100%' },
  clear: { position: 'absolute', top: 4, right: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  liberoFor: { marginTop: Spacing.lg },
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
  numberInput: {
    width: 56,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontFamily: Fonts.display,
    fontSize: FontSize.xl,
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
