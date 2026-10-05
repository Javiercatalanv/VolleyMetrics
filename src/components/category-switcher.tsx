import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { useActiveCategory, useTeamStore } from '@/store/useTeamStore';

import { Text } from './ui/text';

/**
 * The club's categories as pills: tap to switch every tab to that squad,
 * long-press to rename or delete it, and the last pill makes a new one.
 */
export function CategorySwitcher() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();

  const categories = useTeamStore((s) => s.categories);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);
  const active = useActiveCategory();

  const edit = (id: string) => router.push({ pathname: '/category/edit', params: { id } });

  return (
    <View style={styles.wrapper}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('categories.title')} style={styles.pills}>
        {categories.map((category) => {
          const selected = category.id === active?.id;
          return (
            <Pressable
              key={category.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={category.name}
              accessibilityHint={t('categories.hint')}
              // Screen readers can't long-press reliably, so editing is an action too.
              accessibilityActions={[{ name: 'edit', label: t('categories.edit') }]}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === 'edit') edit(category.id);
              }}
              onPress={() => {
                if (selected) return;
                if (Platform.OS !== 'web') Haptics.selectionAsync();
                setActiveCategory(category.id);
              }}
              onLongPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                edit(category.id);
              }}
              style={({ pressed }) => [
                styles.pill,
                {
                  backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                  borderColor: selected ? colors.primary : colors.border,
                },
                pressed && styles.pressed,
              ]}>
              <Text
                variant={selected ? 'subheading' : 'label'}
                numberOfLines={1}
                style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
                {category.name}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('categories.new')}
          onPress={() => router.push('/category/edit')}
          style={({ pressed }) => [
            styles.pill,
            styles.newPill,
            { borderColor: colors.primaryTint },
            pressed && styles.pressed,
          ]}>
          <Plus size={IconSize.sm} color={colors.primaryTint} strokeWidth={2.5} />
          <Text variant="label" style={{ color: colors.primaryTint }}>
            {t('categories.new')}
          </Text>
        </Pressable>
      </View>

      <Text variant="caption" color="textMuted">
        {t('categories.hint')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm, marginBottom: Spacing.xl },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget - 4,
    maxWidth: '100%',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  newPill: { borderStyle: 'dashed', borderWidth: 1.5, paddingHorizontal: Spacing.md },
  pressed: { opacity: 0.7 },
});
