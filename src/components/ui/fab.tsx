import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { useDockTop, useSidePadding } from '@/constants/layout';
import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from './text';

/** Floating primary action. Sits just above the floating dock. */
export function Fab({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const dockTop = useDockTop();
  const side = useSidePadding();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: colors.primary, bottom: dockTop + Spacing.md, right: side },
        pressed && styles.pressed,
      ]}>
      <Icon size={IconSize.lg} color={colors.onPrimary} strokeWidth={2.5} />
      <Text variant="subheading" style={{ color: colors.onPrimary }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  pressed: { opacity: 0.85 },
});
