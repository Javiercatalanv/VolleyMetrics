import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Switch, View } from 'react-native';

import { Button, IconButton } from '@/components/ui/button';
import { Field, MultiChoiceChips, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { snapshotPlayer, useTeamStore } from '@/store/useTeamStore';
import { POSITIONS, type Player, type Position } from '@/types';

export default function PlayerEditScreen() {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const players = useTeamStore((s) => s.players);
  const categories = useTeamStore((s) => s.categories);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);
  const addPlayer = useTeamStore((s) => s.addPlayer);
  const updatePlayer = useTeamStore((s) => s.updatePlayer);
  const removePlayer = useTeamStore((s) => s.removePlayer);
  const restorePlayer = useTeamStore((s) => s.restorePlayer);

  const existing = players.find((p) => p.id === id);

  const [number, setNumber] = useState(existing ? String(existing.number) : '');
  const [name, setName] = useState(existing?.name ?? '');
  const [positions, setPositions] = useState<Position[]>(existing?.positions ?? []);
  const [active, setActive] = useState(existing?.active ?? true);
  // New players join the category currently open.
  const [categoryIds, setCategoryIds] = useState<string[]>(
    existing?.categoryIds ?? [activeCategoryId],
  );
  const [errors, setErrors] = useState<{
    name?: string;
    number?: string;
    positions?: string;
    categories?: string;
  }>({});

  const nameRef = useRef<import('react-native').TextInput>(null);

  const positionOptions = useMemo(
    () =>
      POSITIONS.map((value) => ({
        value,
        label: t(`position.${value}`),
        hint: t(`position.short.${value}`),
      })),
    [t],
  );

  const validate = () => {
    const next: typeof errors = {};

    if (!name.trim()) next.name = t('team.errorName');

    const parsed = Number.parseInt(number, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 99) {
      next.number = t('team.errorNumber');
    } else {
      // Numbers only need to be unique inside a squad: Sub18 and Sub20 can both have a #7.
      const clash = players.find(
        (p) =>
          p.number === parsed &&
          p.id !== existing?.id &&
          p.categoryIds.some((id) => categoryIds.includes(id)),
      );
      if (clash) next.number = t('team.errorNumberTaken', { number: parsed, name: clash.name });
    }

    if (positions.length === 0) next.positions = t('team.errorPositions');
    if (categoryIds.length === 0) next.categories = t('team.errorCategories');

    setErrors(next);
    // Move focus to the first invalid field so the fix is one tap away.
    if (next.name) nameRef.current?.focus();
    return Object.keys(next).length === 0;
  };

  const save = () => {
    if (!validate()) return;
    const payload = {
      number: Number.parseInt(number, 10),
      name: name.trim(),
      positions,
      active,
      categoryIds,
    };
    if (existing) updatePlayer(existing.id, payload);
    else addPlayer(payload);
    router.back();
  };

  const confirmDelete = (player: Player) => {
    Alert.alert(t('team.deleteConfirm', { name: player.name }), t('team.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          const snapshot = snapshotPlayer(player.id);

          removePlayer(player.id);
          // Straight back to the roster: the profile underneath no longer exists.
          router.dismissTo('/team');
          toast({
            message: t('team.deleted'),
            actionLabel: t('common.undo'),
            onAction: () => restorePlayer(player, snapshot),
          });
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? t('team.edit') : t('team.new'),
          headerRight: existing
            ? () => (
                <IconButton
                  icon={Trash2}
                  tone="danger"
                  accessibilityLabel={t('common.delete')}
                  onPress={() => confirmDelete(existing)}
                />
              )
            : undefined,
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <Screen edges={{ top: false, bottom: true }}>
          <View style={styles.form}>
            <TextField
              label={t('team.number')}
              required
              value={number}
              onChangeText={setNumber}
              keyboardType="number-pad"
              maxLength={2}
              error={errors.number}
              onBlur={() => errors.number && validate()}
            />

            <TextField
              ref={nameRef}
              label={t('team.name')}
              required
              value={name}
              onChangeText={setName}
              placeholder={t('team.namePlaceholder')}
              autoCapitalize="words"
              autoComplete="name"
              error={errors.name}
              onBlur={() => errors.name && validate()}
            />

            <Field
              label={t('team.positions')}
              error={errors.positions}
              required>
              <MultiChoiceChips
                options={positionOptions}
                values={positions}
                onChange={(next) => {
                  setPositions(next);
                  if (errors.positions && next.length > 0) {
                    setErrors((prev) => ({ ...prev, positions: undefined }));
                  }
                }}
                accessibilityLabel={t('team.positions')}
              />
            </Field>

            {/* With a single category there is nothing to choose. */}
            {categories.length > 1 ? (
              <Field
                label={t('team.categories')}
                error={errors.categories}
                required>
                <MultiChoiceChips
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  values={categoryIds}
                  onChange={(next) => {
                    setCategoryIds(next);
                    if (errors.categories && next.length > 0) {
                      setErrors((prev) => ({ ...prev, categories: undefined }));
                    }
                  }}
                  accessibilityLabel={t('team.categories')}
                />
              </Field>
            ) : null}

            <Field label={t('team.active')}>
              <View style={styles.switchRow}>
                <Text variant="body" style={styles.flex}>
                  {active ? t('team.active') : t('team.inactive')}
                </Text>
                <Switch
                  value={active}
                  onValueChange={setActive}
                  accessibilityLabel={t('team.active')}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                  thumbColor={colors.surface}
                />
              </View>
            </Field>

            <Button label={t('common.save')} size="lg" fullWidth onPress={save} style={styles.save} />
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 44 },
  save: { marginTop: Spacing.sm },
});
