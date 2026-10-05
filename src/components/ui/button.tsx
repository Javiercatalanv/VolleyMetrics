import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type ViewStyle,
} from 'react-native';

import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  icon?: LucideIcon;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export function Button({
  label,
  icon: Icon,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth,
  disabled,
  onPress,
  style,
  ...rest
}: ButtonProps) {
  const colors = useColors();
  const isDisabled = disabled || loading;

  const palette: Record<Variant, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surfaceAlt, fg: colors.text, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.primaryTint, border: 'transparent' },
    danger: { bg: colors.danger, fg: colors.onDanger, border: colors.danger },
  };
  const tone = palette[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={(event) => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        onPress?.(event);
      }}
      android_ripple={{ color: `${tone.fg}22`, borderless: false }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: tone.bg,
          borderColor: tone.border,
          minHeight: size === 'lg' ? 52 : TouchTarget,
          paddingHorizontal: size === 'lg' ? Spacing.xl : Spacing.lg,
        },
        fullWidth && styles.fullWidth,
        // Opacity-only press feedback: no layout bounds change, no jitter.
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...rest}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="small" color={tone.fg} />
        ) : Icon ? (
          <Icon size={IconSize.md} color={tone.fg} strokeWidth={2} />
        ) : null}
        <Text variant="subheading" style={{ color: tone.fg }} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: LucideIcon;
  /** Required: an icon-only control needs a spoken name. */
  accessibilityLabel: string;
  tone?: 'default' | 'primary' | 'danger';
  size?: number;
  style?: ViewStyle;
}

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  tone = 'default',
  size = IconSize.lg,
  disabled,
  onPress,
  style,
  ...rest
}: IconButtonProps) {
  const colors = useColors();
  const color =
    tone === 'primary' ? colors.primaryTint : tone === 'danger' ? colors.dangerTint : colors.textSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      // Expands the hit box past the glyph so small icons still clear 44pt.
      hitSlop={Math.max(0, (TouchTarget - size) / 2)}
      onPress={(event) => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}>
      <Icon size={size} color={color} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  iconButton: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
});
