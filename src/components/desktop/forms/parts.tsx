import { Check, Trash2, type LucideIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useColors, useScheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { todayISO } from '@/lib/format';

import { DButton, T, TEXT_SIZE } from '../ui';

/** Closes a dialog; opened from a link, with nothing behind it, it goes home. */
export function useClose() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/**
 * A dialog's body and its row of buttons, which stays in view while the body
 * scrolls. Enter saves from any one-line field, as in any computer form.
 */
export function FormDialog({
  children,
  onSave,
  saveLabel,
  saveIcon = Check,
  saveDisabled,
  danger,
  error,
  note,
  noCancel,
  bodyStyle,
}: {
  children: ReactNode;
  onSave: () => void;
  saveLabel?: string;
  saveIcon?: LucideIcon;
  saveDisabled?: boolean;
  /** On the left, away from the rest: deleting what is being edited, or undoing the last one. */
  danger?: { label: string; icon?: LucideIcon; onPress: () => void };
  /** What stops it from saving. */
  error?: string;
  note?: string;
  /** Everything applies as it is changed, so there is nothing to call off. */
  noCancel?: boolean;
  bodyStyle?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const close = useClose();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!saveDisabled) onSave();
      }}
      style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: '0 1 auto', margin: 0 }}>
      {/* What makes Enter submit; the visible button is the same action. */}
      <input type="submit" hidden />
      <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={[styles.body, bodyStyle]}>
        {children}
      </ScrollView>
      <View style={[styles.footer, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {danger ? (
          <DButton label={danger.label} icon={danger.icon ?? Trash2} danger={!danger.icon} onPress={danger.onPress} />
        ) : null}
        {error ? (
          <T color="dangerTint" accessibilityRole="alert" style={styles.flex}>
            {error}
          </T>
        ) : (
          <T size={12} color="textMuted" accessibilityLiveRegion="polite" style={styles.flex}>
            {note ?? ''}
          </T>
        )}
        {noCancel ? null : <DButton label={t('common.cancel')} onPress={close} />}
        <DButton
          label={saveLabel ?? t('common.save')}
          icon={saveIcon}
          variant="primary"
          disabled={saveDisabled}
          onPress={onSave}
        />
      </View>
    </form>
  );
}

/** A control under its name, with what is wrong with it below. */
export function Labeled({
  label,
  error,
  grow,
  children,
  style,
}: {
  label: string;
  error?: string;
  /** Beside others in a row, it takes an equal share of it. */
  grow?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.labeled, grow && styles.flex, style]}>
      <T weight="semibold">{label}</T>
      {children}
      {error ? (
        <T size={12} color="dangerTint" accessibilityRole="alert">
          {error}
        </T>
      ) : null}
    </View>
  );
}

/** Any number of these at once: a filled one is on, and says so with a tick too. */
export function Toggles<V extends string>({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: { value: V; label: string }[];
  values: V[];
  onChange: (values: V[]) => void;
}) {
  const colors = useColors();
  return (
    <View accessibilityLabel={label} style={styles.toggles}>
      {options.map((option) => {
        const on = values.includes(option.value);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={option.label}
            onPress={() => onChange(on ? values.filter((v) => v !== option.value) : [...values, option.value])}
            style={({ hovered }) => [
              styles.toggle,
              on
                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                : { backgroundColor: hovered ? colors.surfaceAlt : colors.surface, borderColor: colors.borderStrong },
            ]}>
            {on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
            <T weight="semibold" tint={on ? colors.onPrimary : colors.text}>
              {option.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A tick box and what it means; either one can be clicked. */
export function CheckRow({
  label,
  checked,
  onChange,
  hideLabel,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** In a table, where the column says it. */
  hideLabel?: boolean;
}) {
  const colors = useColors();
  const scheme = useScheme();
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        style={{ width: 16, height: 16, margin: 0, accentColor: colors.primary, colorScheme: scheme }}
      />
      {hideLabel ? null : <T>{label}</T>}
    </label>
  );
}

/** Today at the latest: everything this app records has already happened. */
export function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const colors = useColors();
  const scheme = useScheme();
  const today = todayISO();
  return (
    <input
      type="date"
      aria-label={label}
      value={value}
      max={today}
      onChange={(event) => {
        // Cleared or half-typed dates come through empty; keep the last good one.
        const next = event.currentTarget.value;
        if (next && next <= today) onChange(next);
      }}
      style={{
        width: '100%',
        height: 32,
        minWidth: 0,
        boxSizing: 'border-box',
        outlineColor: colors.primary,
        padding: '0 8px',
        borderRadius: 6,
        border: `1px solid ${colors.borderStrong}`,
        background: colors.surface,
        color: colors.text,
        colorScheme: scheme,
        fontFamily: Fonts.bodyMedium,
        fontSize: TEXT_SIZE,
      }}
    />
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const colors = useColors();
  return (
    <textarea
      aria-label={label}
      value={value}
      placeholder={placeholder}
      rows={rows}
      onChange={(event) => onChange(event.currentTarget.value)}
      style={{
        width: '100%',
        boxSizing: 'border-box',
        outlineColor: colors.primary,
        padding: '8px 10px',
        resize: 'vertical',
        borderRadius: 6,
        border: `1px solid ${colors.borderStrong}`,
        background: colors.surface,
        color: colors.text,
        fontFamily: Fonts.body,
        fontSize: TEXT_SIZE,
        lineHeight: '19px',
      }}
    />
  );
}

/**
 * A count typed straight in, instead of tapped up and down. In a grid (`cell`
 * is "row:column"), Enter and the up and down arrows move between rows, as on a
 * spreadsheet; Tab goes along the row.
 */
export function CountInput({
  label,
  value,
  onChange,
  max = 999,
  width = 56,
  height = 28,
  big,
  cell,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number;
  width?: number | '100%';
  height?: number;
  /** A set's score, rather than one figure of many. */
  big?: boolean;
  cell?: string;
}) {
  const colors = useColors();
  const move = (from: HTMLInputElement, step: number) => {
    const [row, column] = (cell ?? '').split(':');
    const next = from.form?.querySelector<HTMLInputElement>(`[data-cell="${Number(row) + step}:${column}"]`);
    next?.focus();
    return !!next;
  };
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      title={label}
      data-cell={cell}
      // A zero is an empty box: what was recorded stands out.
      value={value === 0 ? '' : String(value)}
      placeholder="0"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) =>
        onChange(Math.min(max, Number(event.currentTarget.value.replace(/\D/g, '').slice(0, 3)) || 0))
      }
      onKeyDown={(event) => {
        if (!cell) return;
        const step = event.key === 'ArrowDown' || event.key === 'Enter' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
        // Enter on the last row falls through, and saves.
        if (step && (move(event.currentTarget, step) || event.key !== 'Enter')) event.preventDefault();
      }}
      style={{
        width,
        height,
        minWidth: 0,
        boxSizing: 'border-box',
        outlineColor: colors.primary,
        padding: 0,
        textAlign: 'center',
        borderRadius: 4,
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        color: colors.text,
        fontFamily: big ? Fonts.display : value === 0 ? Fonts.body : Fonts.bodySemiBold,
        fontSize: big ? 20 : TEXT_SIZE,
        fontVariantNumeric: 'tabular-nums',
      }}
    />
  );
}

/** Something to do with a file, and what it is for. */
export function ActionRow({
  label,
  hint,
  icon: Icon,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  hint: string;
  icon: LucideIcon;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${hint}`}
      accessibilityState={{ busy: !!busy, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered }) => [
        styles.action,
        { borderColor: colors.borderStrong, backgroundColor: hovered ? colors.surfaceAlt : colors.surface },
      ]}>
      <View style={styles.actionIcon}>
        {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon size={20} color={colors.primaryTint} />}
      </View>
      <View style={styles.flex}>
        <T weight="semibold">{label}</T>
        <T size={12} color="textSecondary">
          {hint}
        </T>
      </View>
    </Pressable>
  );
}

/** A box that says something the scorer must know before going on. */
export function Callout({ children, strong }: { children: string; strong?: boolean }) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.callout, { backgroundColor: strong ? colors.selected : colors.surfaceAlt }]}>
      <T weight={strong ? 'semibold' : 'medium'}>{children}</T>
    </View>
  );
}

/** The official rules, folded away: a click for whoever needs them mid-match. */
export function Rules({ title, children }: { title: string; children: string }) {
  const colors = useColors();
  return (
    <details>
      <summary style={{ cursor: 'pointer', color: colors.textSecondary, fontFamily: Fonts.bodySemiBold, fontSize: TEXT_SIZE }}>
        {title}
      </summary>
      <T size={12} color="textMuted" style={styles.rules}>
        {children}
      </T>
    </details>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  body: { paddingTop: 20, paddingBottom: 24, paddingHorizontal: 24, gap: 18 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderTopWidth: 1,
  },
  labeled: { minWidth: 0, gap: 5 },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 6,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 6,
  },
  actionIcon: { width: 24, alignItems: 'center' },
  callout: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 6 },
  rules: { marginTop: 6 },
});
