import { Stack } from 'expo-router';

import { useCategoryForm } from '@/hooks/forms/use-category-form';
import { useTranslation } from '@/i18n';
import { MAX_CATEGORY_NAME } from '@/lib/categories';

import { Input } from '../ui';
import { FormDialog, Labeled } from './parts';

export function DesktopCategoryForm() {
  const { t } = useTranslation();
  const form = useCategoryForm();
  return (
    <FormDialog
      onSave={form.save}
      danger={form.canDelete ? { label: t('common.delete'), onPress: form.confirmDelete } : undefined}
      note={form.existing && !form.canDelete ? t('categories.lastOne') : undefined}>
      <Stack.Screen options={{ title: form.existing ? t('categories.edit') : t('categories.new') }} />
      <Labeled label={t('categories.name')} error={form.error}>
        <Input
          label={t('categories.name')}
          placeholder={t('categories.namePlaceholder')}
          value={form.name}
          onChange={(value) => form.setName(value.slice(0, MAX_CATEGORY_NAME))}
          invalid={!!form.error}
          autoFocus
        />
      </Labeled>
    </FormDialog>
  );
}
