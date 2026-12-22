import { Stack } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { DesktopCategoryForm } from '@/components/desktop/forms/category';
import { Button, IconButton } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useCategoryForm } from '@/hooks/forms/use-category-form';
import { useTranslation } from '@/i18n';
import { MAX_CATEGORY_NAME } from '@/lib/categories';

export default function CategoryEditScreen() {
  return useDesktop() ? <DesktopCategoryForm /> : <PhoneCategoryForm />;
}

function PhoneCategoryForm() {
  const { t } = useTranslation();

  const { existing, canDelete, name, setName, error, save, confirmDelete } = useCategoryForm();

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? t('categories.edit') : t('categories.new'),
          headerRight: canDelete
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
              label={t('categories.name')}
              required
              value={name}
              onChangeText={setName}
              placeholder={t('categories.namePlaceholder')}
              maxLength={MAX_CATEGORY_NAME}
              autoCapitalize="words"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={save}
              error={error}
            />

            {existing && !canDelete ? (
              <Text variant="caption" color="textMuted">
                {t('categories.lastOne')}
              </Text>
            ) : null}

            <Button label={t('common.save')} size="lg" fullWidth onPress={save} />
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
});
