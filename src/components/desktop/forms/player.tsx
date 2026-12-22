import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePlayerForm } from '@/hooks/forms/use-player-form';
import { useTranslation } from '@/i18n';
import { POSITIONS } from '@/types';

import { Input } from '../ui';
import { CheckRow, FormDialog, Labeled, Toggles } from './parts';

export function DesktopPlayerForm() {
  const { t } = useTranslation();
  const form = usePlayerForm();
  const { existing, errors } = form;
  return (
    <FormDialog
      onSave={form.save}
      danger={existing ? { label: t('common.delete'), onPress: form.confirmDelete } : undefined}>
      <Stack.Screen options={{ title: existing ? t('team.edit') : t('team.new') }} />
      <View style={styles.row}>
        <Labeled label={t('team.number')} style={styles.number}>
          <Input
            label={t('team.number')}
            value={form.number}
            onChange={(value) => form.setNumber(value.replace(/\D/g, '').slice(0, 2))}
            invalid={!!errors.number}
            autoFocus={!existing}
          />
        </Labeled>
        <Labeled grow label={t('team.name')} error={errors.name ?? errors.number}>
          <Input
            label={t('team.name')}
            placeholder={t('team.namePlaceholder')}
            value={form.name}
            onChange={form.setName}
            invalid={!!errors.name}
          />
        </Labeled>
      </View>
      <Labeled label={t('team.positions')} error={errors.positions}>
        <Toggles
          label={t('team.positions')}
          options={POSITIONS.map((value) => ({ value, label: t(`position.${value}`) }))}
          values={form.positions}
          onChange={form.setPositions}
        />
      </Labeled>
      {/* With a single squad there is nothing to choose. */}
      {form.categories.length > 1 ? (
        <Labeled label={t('team.categories')} error={errors.categories}>
          <Toggles
            label={t('team.categories')}
            options={form.categories.map((c) => ({ value: c.id, label: c.name }))}
            values={form.categoryIds}
            onChange={form.setCategoryIds}
          />
        </Labeled>
      ) : null}
      <CheckRow label={t('team.active')} checked={form.active} onChange={form.setActive} />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  number: { width: 72 },
});
