import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Button, IconButton } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { MAX_CATEGORY_NAME, categoryFootprint, isCategoryNameTaken } from '@/lib/categories';
import { useTeamStore } from '@/store/useTeamStore';

export default function CategoryEditScreen() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const categories = useTeamStore((s) => s.categories);
  const addCategory = useTeamStore((s) => s.addCategory);
  const renameCategory = useTeamStore((s) => s.renameCategory);
  const removeCategory = useTeamStore((s) => s.removeCategory);
  const restoreClub = useTeamStore((s) => s.restoreClub);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);

  const existing = categories.find((c) => c.id === id);
  const canDelete = !!existing && categories.length > 1;

  const [name, setName] = useState(existing?.name ?? '');
  const [error, setError] = useState<string>();

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('categories.errorName'));
      return;
    }
    if (isCategoryNameTaken(categories, trimmed, existing?.id)) {
      setError(t('categories.errorTaken', { name: trimmed }));
      return;
    }
    if (existing) {
      renameCategory(existing.id, trimmed);
    } else {
      // A new category opens straight away, ready for its first players.
      setActiveCategory(addCategory(trimmed).id);
    }
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    const state = useTeamStore.getState();
    const footprint = categoryFootprint(state, existing.id);

    Alert.alert(
      t('categories.deleteConfirm', { name: existing.name }),
      t('categories.deleteBody', {
        matches: footprint.matches,
        videos: footprint.videos,
        players: footprint.onlyHere,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            // Everything it touches, so Undo can put the club back exactly.
            const { categories: c, players, matches, videos, assessments, activeCategoryId } =
              useTeamStore.getState();
            const snapshot = { categories: c, players, matches, videos, assessments };

            removeCategory(existing.id);
            router.back();
            toast({
              message: t('categories.deleted'),
              actionLabel: t('common.undo'),
              onAction: () => restoreClub(snapshot, activeCategoryId),
            });
          },
        },
      ],
    );
  };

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
              onChangeText={(value) => {
                setName(value);
                if (error) setError(undefined);
              }}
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
