import DateTimePicker from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { toISODate } from '@/lib/format';

import { Button } from './button';
import { Field } from './fields';
import { Text } from './text';

/**
 * A labelled date, shown in words and edited with the system picker: inline on
 * iOS (closed with Done), the native dialog on Android. Future dates are off
 * limits — everything this app records has already happened.
 */
export function DateField({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  /** ISO date, `YYYY-MM-DD`. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const colors = useColors();
  const { t, formatDate } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Field label={label} required={required}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDate(value, 'long')}`}
        onPress={() => setOpen((prev) => !prev)}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          pressed && styles.pressed,
        ]}>
        <CalendarDays size={IconSize.md} color={colors.textSecondary} />
        <Text variant="body" style={styles.flex}>
          {formatDate(value, 'long')}
        </Text>
      </Pressable>
      {open ? (
        <View style={styles.picker}>
          <DateTimePicker
            value={new Date(`${value}T00:00:00`)}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            maximumDate={new Date()}
            onChange={(event, selected) => {
              if (Platform.OS !== 'ios') setOpen(false);
              if (event.type === 'set' && selected) onChange(toISODate(selected));
            }}
          />
          {Platform.OS === 'ios' ? (
            <Button label={t('common.done')} variant="secondary" onPress={() => setOpen(false)} />
          ) : null}
        </View>
      ) : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  picker: { gap: Spacing.sm, marginTop: Spacing.sm },
});
