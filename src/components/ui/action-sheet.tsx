import type { LucideIcon } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth } from '@/constants/layout';
import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { Button } from './button';
import { Text } from './text';

export interface SheetOption {
  key: string;
  label: string;
  help?: string;
  icon: LucideIcon;
  onPress: () => void;
}

/**
 * Bottom sheet for choosing between a few actions. Dismissible by the backdrop,
 * by the cancel button and by the system back gesture, so it is never a trap.
 */
export function ActionSheet({
  visible,
  title,
  options,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SheetOption[];
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        style={[styles.backdrop, { backgroundColor: colors.scrim }]}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            paddingBottom: insets.bottom + Spacing.lg,
            paddingLeft: Spacing.lg + insets.left,
            paddingRight: Spacing.lg + insets.right,
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
        <Text variant="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>

        {options.map((option) => (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityHint={option.help}
            onPress={() => {
              onClose();
              option.onPress();
            }}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.optionIcon, { backgroundColor: colors.primarySoft }]}>
              <option.icon size={IconSize.lg} color={colors.primaryTint} strokeWidth={2} />
            </View>
            <View style={styles.optionText}>
              <Text variant="subheading">{option.label}</Text>
              {option.help ? (
                <Text variant="caption" color="textMuted">
                  {option.help}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}

        <Button label={t('common.cancel')} variant="ghost" fullWidth onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    // On a wide screen the sheet stays sheet-sized, centred, instead of stretching edge to edge.
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.sm,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.sm },
  title: { marginBottom: Spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + 20,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 1 },
  pressed: { opacity: 0.7 },
});
