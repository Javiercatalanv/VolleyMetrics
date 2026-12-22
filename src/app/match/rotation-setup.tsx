import { Redirect, Stack } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Court } from '@/components/court';
import { Jersey } from '@/components/jersey';
import { DesktopRotationForm } from '@/components/desktop/forms/rotation';
import { Button } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { ChoiceChips, Field, MultiChoiceChips, SegmentedControl } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Fonts, FontSize, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useRotationForm } from '@/hooks/forms/use-rotation-form';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Side } from '@/lib/rotation';
import { useLiveStore } from '@/store/useLiveStore';
import type { LiveMatch } from '@/types';

const NO_LIBERO = 'none';

export default function RotationSetupScreen() {
  const live = useLiveStore((s) => s.live);
  const desktop = useDesktop();
  if (!live) return <Redirect href="/matches" />;
  return desktop ? <DesktopRotationForm live={live} /> : <PhoneRotationForm live={live} />;
}

function PhoneRotationForm({ live }: { live: LiveMatch }) {
  const colors = useColors();
  const { t } = useTranslation();
  const {
    setIndex,
    roster,
    playerById,
    knownServer,
    pickedServer,
    setPickedServer,
    serving,
    lineup,
    them,
    setTheirs,
    error,
    clearError,
    save,
  } = useRotationForm(live);
  const { us, setUs, inLineup, bench: benchPlayers, libero, liberoFor } = lineup;
  const [selected, setSelected] = useState<number | null>(0);

  const teamName = (side: Side) => (side === 'us' ? t('matches.us') : t('matches.them'));

  /** Puts a player in the selected position. */
  const place = (playerId: string) => {
    if (selected === null) return;
    const next = lineup.placed(selected, playerId);
    setUs(next);
    clearError();
    // Move on to the next empty position, so a full lineup is six quick taps.
    const nextEmpty = next.findIndex((slot) => slot === null);
    setSelected(nextEmpty >= 0 ? nextEmpty : null);
  };

  const clear = (index: number) =>
    setUs((prev) => prev.map((slot, i) => (i === index ? null : slot)));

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
            lineup.setLibero(value === NO_LIBERO ? null : value);
            clearError();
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
                  lineup.setLiberoFor(values);
                  clearError();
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
              onChangeText={(value) => setTheirs(index, value)}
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
