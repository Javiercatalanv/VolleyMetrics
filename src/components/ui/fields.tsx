import * as Haptics from 'expo-haptics';
import { Check, Minus, Plus } from 'lucide-react-native';
import { type ReactNode, type Ref } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { FontSize, Fonts, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from './text';

export interface FieldProps {
  label: string;
  /** Persistent helper copy, shown under the control rather than as a placeholder. */
  help?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

/** Wraps any control with a visible label, helper text and an error slot. */
export function Field({ label, help, error, required, children }: FieldProps) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text variant="label" color="textSecondary">
        {label}
        {required ? <Text variant="label" style={{ color: colors.dangerTint }}> *</Text> : null}
      </Text>
      {children}
      {error ? (
        // role="alert" so screen readers announce the failure as it appears.
        <Text variant="caption" style={{ color: colors.dangerTint }} accessibilityRole="alert">
          {error}
        </Text>
      ) : help ? (
        <Text variant="caption" color="textMuted">
          {help}
        </Text>
      ) : null}
    </View>
  );
}

export interface TextFieldProps extends TextInputProps {
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  /** React 19 passes `ref` as a plain prop; forwarded to the underlying input. */
  ref?: Ref<TextInput>;
}

export function TextField({ label, help, error, required, style, ref, ...rest }: TextFieldProps) {
  const colors = useColors();
  return (
    <Field label={label} help={help} error={error} required={required}>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: error ? colors.danger : colors.border,
            color: colors.text,
          },
          style,
        ]}
        {...rest}
      />
    </Field>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.segmented, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              selected && { backgroundColor: colors.primary },
              pressed && !selected && { opacity: 0.6 },
            ]}>
            <Text
              variant="label"
              numberOfLines={1}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Numeric stepper for stat entry: tapping is faster and less error-prone than
 * typing on the bench, but the value stays editable for big corrections.
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  const colors = useColors();

  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next === value) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    onChange(next);
  };

  return (
    <View style={[styles.stepper, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} −1`}
        disabled={value <= min}
        onPress={() => step(-1)}
        style={({ pressed }) => [
          styles.stepperButton,
          pressed && { opacity: 0.6 },
          value <= min && styles.stepperDisabled,
        ]}>
        <Minus size={IconSize.md} color={colors.text} strokeWidth={2.5} />
      </Pressable>

      <TextInput
        accessibilityLabel={label}
        value={String(value)}
        keyboardType="number-pad"
        selectTextOnFocus
        onChangeText={(text) => {
          const parsed = Number.parseInt(text.replace(/[^0-9]/g, ''), 10);
          onChange(Number.isNaN(parsed) ? min : Math.min(max, Math.max(min, parsed)));
        }}
        style={[styles.stepperValue, { color: colors.text }]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} +1`}
        disabled={value >= max}
        onPress={() => step(1)}
        style={({ pressed }) => [
          styles.stepperButton,
          pressed && { opacity: 0.6 },
          value >= max && styles.stepperDisabled,
        ]}>
        <Plus size={IconSize.md} color={colors.text} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.xs },
  input: {
    minHeight: TouchTarget,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontFamily: Fonts.body,
    fontSize: FontSize.md,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  stepperButton: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDisabled: { opacity: 0.35 },
  stepperValue: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.display,
    fontSize: FontSize.xl,
    fontVariant: ['tabular-nums'],
    paddingVertical: Spacing.xs,
  },
});

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  /** Optional short code shown alongside, e.g. a position abbreviation. */
  hint?: string;
}

/**
 * Wrapping chip group for choices that don't fit a segmented control. Selected
 * state is carried by fill *and* weight, so it survives a colour-blind read.
 */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={chipStyles.group}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              chipStyles.chip,
              {
                backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
              pressed && { opacity: 0.7 },
            ]}>
            <Text
              variant={selected ? 'subheading' : 'label'}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {option.label}
            </Text>
            {option.hint ? (
              <Text
                variant="caption"
                style={{ color: selected ? colors.onPrimary : colors.textMuted }}>
                {option.hint}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Like `ChoiceChips`, but any number can be on at once; a tick marks each one. */
export function MultiChoiceChips<T extends string>({
  options,
  values,
  onChange,
  accessibilityLabel,
}: {
  options: ChoiceOption<T>[];
  values: T[];
  onChange: (values: T[]) => void;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <View accessibilityLabel={accessibilityLabel} style={chipStyles.group}>
      {options.map((option) => {
        const selected = values.includes(option.value);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onChange(
                selected ? values.filter((v) => v !== option.value) : [...values, option.value],
              );
            }}
            style={({ pressed }) => [
              chipStyles.chip,
              {
                backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
              pressed && { opacity: 0.7 },
            ]}>
            {selected ? <Check size={IconSize.sm} color={colors.onPrimary} strokeWidth={3} /> : null}
            <Text
              variant={selected ? 'subheading' : 'label'}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {option.label}
            </Text>
            {option.hint ? (
              <Text
                variant="caption"
                style={{ color: selected ? colors.onPrimary : colors.textMuted }}>
                {option.hint}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const chipStyles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
