import { useRouter } from 'expo-router';
import { Search, type LucideIcon } from 'lucide-react-native';
import { type ReactNode } from 'react';
import {
  Pressable,
  Text as RNText,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Fonts, type ColorName } from '@/constants/theme';
import { useColors, useScheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { shortcut } from '@/lib/desktop-keys';
import { usePalette } from '@/store/usePalette';

/**
 * The computer's own set of parts: 14 px text, 32 px controls and panes split by
 * hairlines, sized for a mouse at a desk. The phone keeps the ones in `ui/`.
 */

/**
 * The size of body text and of what is typed. Not 13: on Windows at 100 % scale
 * Barlow Medium's "i" loses its dot there, and "Nadie" reads "Nadle".
 */
export const TEXT_SIZE = 14;

/** Panes sit side by side from this window width; narrower, they stack and the page scrolls. */
const SIDE_BY_SIDE_MIN = 1180;

export const useSideBySide = () => useWindowDimensions().width >= SIDE_BY_SIDE_MIN;

type Weight = 'regular' | 'medium' | 'semibold' | 'display';

const FAMILY: Record<Weight, string> = {
  regular: Fonts.body,
  medium: Fonts.bodyMedium,
  semibold: Fonts.bodySemiBold,
  display: Fonts.display,
};

/** Text at desktop sizes. Figures are tabular everywhere, so columns line up. */
export function T({
  size = TEXT_SIZE,
  weight = 'regular',
  color = 'text',
  tint,
  style,
  ...rest
}: Omit<TextProps, 'style'> & {
  size?: number;
  weight?: Weight;
  color?: ColorName;
  /** A colour from outside the text tokens, such as a sidebar's. */
  tint?: string;
  style?: StyleProp<TextStyle>;
}) {
  const colors = useColors();
  return (
    <RNText
      {...rest}
      style={[
        {
          fontFamily: FAMILY[weight],
          fontSize: size,
          lineHeight: Math.round(size * (weight === 'display' ? 1.15 : 1.38)),
          color: tint ?? colors[color],
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
    />
  );
}

/** A pane's title. */
export function Title({ children, size = 18, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) {
  return (
    <T size={size} weight="display" accessibilityRole="header" aria-level={2} style={style}>
      {children}
    </T>
  );
}

export function Kbd({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={[styles.kbd, { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong }]}>
      <T size={11} weight="semibold" color="textSecondary">
        {children}
      </T>
    </View>
  );
}

export function DButton({
  label,
  icon: Icon,
  kbd,
  variant = 'default',
  danger,
  iconOnly,
  small,
  disabled,
  onPress,
  style,
}: {
  /** Always given: an icon-only button says it to screen readers and in its tooltip. */
  label: string;
  icon?: LucideIcon;
  kbd?: string;
  variant?: 'default' | 'primary' | 'plain';
  danger?: boolean;
  iconOnly?: boolean;
  small?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const fg = variant === 'primary' ? colors.onPrimary : danger ? colors.dangerTint : colors.text;
  const height = small ? 28 : 32;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      // A tooltip on the web, where these live.
      {...(iconOnly ? { title: label } : {})}
      style={({ hovered, pressed }) => [
        styles.button,
        { height },
        iconOnly ? { width: height } : { paddingHorizontal: 12 },
        variant === 'primary'
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : variant === 'plain'
            ? { backgroundColor: hovered ? colors.surfaceAlt : 'transparent', borderColor: 'transparent' }
            : { backgroundColor: hovered ? colors.surfaceAlt : colors.surface, borderColor: colors.borderStrong },
        variant === 'primary' && hovered && styles.hovered,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {Icon ? <Icon size={16} color={fg} strokeWidth={2} /> : null}
      {iconOnly ? null : (
        <T weight="semibold" tint={fg} numberOfLines={1}>
          {label}
        </T>
      )}
      {kbd ? <Kbd>{kbd}</Kbd> : null}
    </Pressable>
  );
}

/** Text that goes somewhere. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ hovered }) => hovered && styles.hovered}>
      <T weight="semibold" color="primaryTint" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

/** A few views of the same thing, one at a time. */
export function Segmented<V extends string>({
  label,
  options,
  value,
  onChange,
  stretch,
}: {
  label: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
  stretch?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.segments, { backgroundColor: colors.surfaceSunken }]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(option.value)}
            style={({ hovered }) => [
              styles.segment,
              stretch && styles.segmentStretch,
              (on || hovered) && { backgroundColor: on ? colors.surface : colors.surfaceAlt },
            ]}>
            <T size={12} weight="semibold" color={on ? 'text' : 'textSecondary'} numberOfLines={1}>
              {option.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The system's own drop-down: it types ahead, and needs no room of its own. */
export function Select<V extends string>({
  label,
  options,
  value,
  onChange,
  width,
  height = 32,
  tone = 'page',
}: {
  label: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
  width: number | '100%';
  height?: number;
  tone?: 'page' | 'sidebar';
}) {
  const colors = useColors();
  const scheme = useScheme();
  const onSidebar = tone === 'sidebar';
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value as V)}
      style={{
        width,
        height,
        minWidth: 0,
        boxSizing: 'border-box',
        outlineColor: colors.primary,
        padding: '0 6px',
        borderRadius: 6,
        border: `1px solid ${onSidebar ? colors.sidebarBorder : colors.borderStrong}`,
        background: onSidebar ? colors.sidebarAlt : colors.surface,
        color: onSidebar ? colors.onSidebar : colors.text,
        colorScheme: onSidebar ? 'dark' : scheme,
        fontFamily: onSidebar ? Fonts.bodySemiBold : Fonts.bodyMedium,
        fontSize: TEXT_SIZE,
      }}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** One line of text, with a label the page may show or not. */
export function Input({
  label,
  value,
  onChange,
  placeholder,
  suggestions,
  autoFocus,
  invalid,
  onEnter,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Offered as the user types. */
  suggestions?: string[];
  autoFocus?: boolean;
  invalid?: boolean;
  onEnter?: () => void;
}) {
  const colors = useColors();
  const scheme = useScheme();
  const listId = suggestions?.length ? `list-${label.replace(/\W+/g, '-')}` : undefined;
  return (
    <>
      <input
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={placeholder}
        list={listId}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onEnter?.();
        }}
        style={{
          width: '100%',
          height: 32,
          minWidth: 0,
          boxSizing: 'border-box',
          outlineColor: colors.primary,
          padding: '0 10px',
          borderRadius: 6,
          border: `1px solid ${invalid ? colors.danger : colors.borderStrong}`,
          background: colors.surface,
          color: colors.text,
          colorScheme: scheme,
          fontFamily: Fonts.bodyMedium,
          fontSize: TEXT_SIZE,
        }}
      />
      {listId ? (
        <datalist id={listId}>
          {suggestions?.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}

/** A jersey number, the way every desktop list shows it. */
export function Num({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.num, { backgroundColor: colors.surfaceAlt }]}>
      <T size={15} weight="display">
        {children}
      </T>
    </View>
  );
}

/** Number and name, the row header of every player table. */
export function PlayerName({ number, name }: { number: number; name: string }) {
  return (
    <View style={styles.playerName}>
      <Num>{number}</Num>
      <T weight="semibold" numberOfLines={1} style={styles.shrink}>
        {name}
      </T>
    </View>
  );
}

/** A figure over its name. */
export function Fact({ label, value, color }: { label: string; value: string; color?: ColorName }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <T size={26} weight="display" color={color}>
        {value}
      </T>
      <T size={12} color="textMuted">
        {label}
      </T>
    </View>
  );
}

/** A figure with a bar as long as its share of `max`. */
export function Meter({
  label,
  leading,
  display,
  value,
  max,
  color,
  strong,
  labelWidth = 132,
}: {
  label: string;
  leading?: ReactNode;
  display: string;
  value: number;
  max: number;
  color: string;
  strong?: boolean;
  labelWidth?: number;
}) {
  const colors = useColors();
  const width = max > 0 ? Math.max(0, Math.min(100, (100 * value) / max)) : 0;
  return (
    <View accessible accessibilityLabel={`${label}: ${display}`} style={styles.meter}>
      {leading}
      <T weight={strong ? 'semibold' : 'regular'} numberOfLines={1} style={{ width: labelWidth }}>
        {label}
      </T>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${width}%`, backgroundColor: color }]} />
      </View>
      <T size={18} weight="display" style={styles.meterValue}>
        {display}
      </T>
    </View>
  );
}

export interface Share {
  label: string;
  value: number;
  /** Fill and the label colour that reads on it. */
  fill: string;
  on: string;
}

/** A whole cut in its shares: the count in each piece, the percentage in the key below. */
export function SplitBar({ shares, height = 28 }: { shares: Share[]; height?: number }) {
  const shown = shares.filter((s) => s.value > 0);
  const total = shown.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return null;
  const percent = (value: number) => `${Math.round((100 * value) / total)}%`;
  return (
    <View accessible accessibilityLabel={shown.map((s) => `${s.label}: ${s.value}, ${percent(s.value)}`).join('. ')}>
      <View style={[styles.split, { height }]}>
        {shown.map((s) => (
          <View key={s.label} style={[styles.piece, { flexGrow: s.value, backgroundColor: s.fill }]}>
            <T weight="semibold" tint={s.on} numberOfLines={1}>
              {s.value}
            </T>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {shown.map((s) => (
          <Key key={s.label} color={s.fill} label={`${s.label} ${percent(s.value)}`} />
        ))}
      </View>
    </View>
  );
}

/** One entry of a chart's key. */
export function Key({ color, label }: { color: string | string[]; label: string }) {
  return (
    <View style={styles.key}>
      {(Array.isArray(color) ? color : [color]).map((c) => (
        <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
      ))}
      <T size={12} color="textSecondary">
        {label}
      </T>
    </View>
  );
}

/** Opens the search box; it reads as one, so it sits where people look for it. */
export function SearchButton() {
  const colors = useColors();
  const { t } = useTranslation();
  const show = usePalette((s) => s.show);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('desktop.search')}
      onPress={show}
      style={({ hovered }) => [
        styles.search,
        { backgroundColor: hovered ? colors.surfaceAlt : colors.background, borderColor: colors.borderStrong },
      ]}>
      <Search size={15} color={colors.textMuted} />
      <T color="textMuted" numberOfLines={1} style={styles.flex}>
        {t('desktop.search')}
      </T>
      <Kbd>{shortcut('K')}</Kbd>
    </Pressable>
  );
}

/** The strip across the top of every page: its name, then what can be done here. */
export function PageBar({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <T size={24} weight="display" accessibilityRole="header" aria-level={1} numberOfLines={1} style={styles.flex}>
        {title}
      </T>
      {children}
      <SearchButton />
      {actions}
    </View>
  );
}

/** What an empty pane says, and the way out of it. */
export function EmptyPane({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <T size={20} weight="display" style={styles.center}>
        {title}
      </T>
      {body ? (
        <T size={14} color="textSecondary" style={[styles.center, styles.measure]}>
          {body}
        </T>
      ) : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

/** Opens a match, or a player, beside its list. */
export function useOpen() {
  const router = useRouter();
  return {
    match: (id: string) => router.navigate({ pathname: '/matches', params: { id } }),
    player: (id: string) => router.navigate({ pathname: '/team', params: { id } }),
  };
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  kbd: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 6,
  },
  hovered: { opacity: 0.88 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  segments: { flexDirection: 'row', gap: 2, padding: 2, borderRadius: 7 },
  segment: { height: 28, paddingHorizontal: 12, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  segmentStretch: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  num: { width: 24, height: 24, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  playerName: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  fact: { minWidth: 0 },
  meter: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 26 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  meterValue: { minWidth: 38, textAlign: 'right' },
  split: { flexDirection: 'row', gap: 2 },
  piece: { flexBasis: 0, minWidth: 0, paddingHorizontal: 8, justifyContent: 'center', overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 290,
    flexShrink: 1,
    height: 32,
    paddingLeft: 10,
    paddingRight: 6,
    borderWidth: 1,
    borderRadius: 6,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
  },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 72, paddingHorizontal: 24 },
  center: { textAlign: 'center' },
  measure: { maxWidth: 440 },
  emptyAction: { marginTop: 12 },
});
