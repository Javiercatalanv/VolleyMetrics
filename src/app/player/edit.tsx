import { Stack } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useMemo, useRef } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Switch, View } from 'react-native';

import { DesktopPlayerForm } from '@/components/desktop/forms/player';
import { Button, IconButton } from '@/components/ui/button';
import { Field, MultiChoiceChips, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { usePlayerForm } from '@/hooks/forms/use-player-form';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { POSITIONS } from '@/types';

export default function PlayerEditScreen() {
  return useDesktop() ? <DesktopPlayerForm /> : <PhonePlayerForm />;
}

function PhonePlayerForm() {
  const colors = useColors();
  const { t } = useTranslation();

  const {
    existing,
    categories,
    number,
    setNumber,
    name,
    setName,
    positions,
    setPositions,
    active,
    setActive,
    categoryIds,
    setCategoryIds,
    errors,
    validate,
    save,
    confirmDelete,
  } = usePlayerForm();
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

  const submit = () => {
    // Move focus to the first invalid field so the fix is one tap away.
    if (save()?.name) nameRef.current?.focus();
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
                  onPress={confirmDelete}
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
                onChange={setPositions}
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
                  onChange={setCategoryIds}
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

            <Button label={t('common.save')} size="lg" fullWidth onPress={submit} style={styles.save} />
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
