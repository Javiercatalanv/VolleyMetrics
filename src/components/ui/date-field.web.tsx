import { CalendarDays } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Fonts, IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors, useScheme } from '@/hooks/use-theme';
import { toISODate } from '@/lib/format';

import { Field } from './fields';

/**
 * The Mac and browser side of `date-field.tsx`: the system date input, which
 * types with the keyboard and opens a calendar. Future dates are off limits —
 * everything this app records has already happened.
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
  const scheme = useScheme();
  const today = toISODate(new Date());

  return (
    <Field label={label} required={required}>
      <View style={[styles.box, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        <CalendarDays size={IconSize.md} color={colors.textSecondary} />
        <input
          type="date"
          aria-label={label}
          value={value}
          max={today}
          required={required}
          onChange={(event) => {
            // Cleared or half-typed dates come through empty; keep the last good one.
            const next = event.currentTarget.value;
            if (next && next <= today) onChange(next);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: colors.text,
            colorScheme: scheme,
            fontFamily: Fonts.body,
            fontSize: 16,
            padding: 0,
          }}
        />
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
