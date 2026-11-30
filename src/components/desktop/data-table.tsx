import { ArrowDown, ArrowUp, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Card } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

export interface Column<T> {
  key: string;
  label: string;
  /** Share of the spare width; ignored when `width` is set. */
  flex?: number;
  width?: number;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => ReactNode;
  /** Makes the column sortable by clicking its heading. */
  sortValue?: (row: T) => number | string;
}

export interface RowAction<T> {
  icon: LucideIcon;
  label: string;
  tone?: 'default' | 'danger';
  onPress: (row: T) => void;
}

/**
 * The desktop's list: one row per record, the columns a coach compares down
 * the page, sorted by a click on a heading. A row opens with a click; its
 * actions (delete…) show on hover, and stay reachable for screen readers.
 */
export function DataTable<T>({
  columns,
  rows,
  keyOf,
  rowLabel,
  onRowPress,
  actions,
  initialSort,
  muted,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  /** What a screen reader says for the row. */
  rowLabel: (row: T) => string;
  onRowPress?: (row: T) => void;
  actions?: RowAction<T>[];
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  /** Rows drawn at reduced emphasis, like inactive players. */
  muted?: (row: T) => boolean;
  empty?: ReactNode;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const [sort, setSort] = useState(initialSort);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const actionsWidth = (actions?.length ?? 0) * 32 + Spacing.md;

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.key === sort?.key);
    if (!sort || !column?.sortValue) return rows;
    const value = column.sortValue;
    const sign = sort.direction === 'asc' ? 1 : -1;
    // Stable: equal values keep the order they came in.
    return rows
      .map((row, index) => ({ row, index }))
      .sort((a, b) => {
        const x = value(a.row);
        const y = value(b.row);
        const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return order * sign || a.index - b.index;
      })
      .map(({ row }) => row);
  }, [rows, columns, sort]);

  const toggle = (column: Column<T>) => {
    if (!column.sortValue) return;
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : // Numbers read best biggest first; words, A to Z.
          { key: column.key, direction: column.align === 'right' ? 'desc' : 'asc' },
    );
  };

  const cellStyle = (column: Column<T>): ViewStyle => ({
    ...(column.width ? { width: column.width } : { flex: column.flex ?? 1 }),
    alignItems:
      column.align === 'right' ? 'flex-end' : column.align === 'center' ? 'center' : 'flex-start',
  });

  return (
    <Card tone="flat" padded={false}>
      <View accessibilityRole="header" style={[styles.row, styles.head, { borderColor: colors.border }]}>
        {columns.map((column) => {
          const active = sort?.key === column.key;
          const Arrow = sort?.direction === 'asc' ? ArrowUp : ArrowDown;
          return (
            <Pressable
              key={column.key}
              disabled={!column.sortValue}
              accessibilityRole={column.sortValue ? 'button' : undefined}
              accessibilityLabel={column.label}
              onPress={() => toggle(column)}
              style={[styles.cell, cellStyle(column)]}>
              {({ hovered }) => (
                <View style={styles.headCell}>
                  <Text
                    variant="caption"
                    uppercase
                    numberOfLines={1}
                    color={active || (hovered && column.sortValue) ? 'text' : 'textMuted'}>
                    {column.label}
                  </Text>
                  {active ? <Arrow size={IconSize.sm - 4} color={colors.text} strokeWidth={2.5} /> : null}
                </View>
              )}
            </Pressable>
          );
        })}
        {actions ? <View style={{ width: actionsWidth }} /> : null}
      </View>

      {sorted.length === 0 ? <View style={styles.empty}>{empty}</View> : null}

      {sorted.map((row, index) => {
        const key = keyOf(row);
        const hovered = hoveredKey === key;
        const hover = {
          onHoverIn: () => setHoveredKey(key),
          onHoverOut: () => setHoveredKey((current) => (current === key ? null : current)),
        };
        return (
          // The actions sit beside the row's button, not inside it: a button can't hold buttons.
          <View
            key={key}
            style={[
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
              hovered && onRowPress && { backgroundColor: colors.surfaceAlt },
            ]}>
            <Pressable
              {...hover}
              accessibilityRole={onRowPress ? 'button' : undefined}
              accessibilityLabel={rowLabel(row)}
              accessibilityActions={actions?.map((a) => ({ name: a.label, label: a.label }))}
              onAccessibilityAction={(event) =>
                actions?.find((a) => a.label === event.nativeEvent.actionName)?.onPress(row)
              }
              disabled={!onRowPress}
              onPress={() => onRowPress?.(row)}
              style={styles.row}>
              {columns.map((column) => (
                <View key={column.key} style={[styles.cell, cellStyle(column), muted?.(row) && styles.muted]}>
                  {column.render(row)}
                </View>
              ))}
              {actions ? <View style={{ width: actionsWidth }} /> : null}
            </Pressable>
            {actions ? (
              <Pressable
                {...hover}
                accessibilityLabel={t('desktop.rowActions')}
                style={[styles.actions, { width: actionsWidth }, !hovered && styles.hidden]}>
                {actions.map((action) => (
                  <Pressable
                    key={action.label}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    onPress={() => action.onPress(row)}
                    style={({ hovered: over }) => [
                      styles.action,
                      over && {
                        backgroundColor: action.tone === 'danger' ? colors.lossSoft : colors.surfaceSunken,
                      },
                    ]}>
                    <action.icon
                      size={IconSize.sm}
                      color={action.tone === 'danger' ? colors.dangerTint : colors.textSecondary}
                    />
                  </Pressable>
                ))}
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

/** A plain table cell: one line, numbers in tabular figures so columns line up. */
export function Cell({
  children,
  strong,
  muted,
  numeric,
}: {
  children: ReactNode;
  strong?: boolean;
  muted?: boolean;
  numeric?: boolean;
}) {
  return (
    <Text
      variant={strong ? 'bodyStrong' : 'body'}
      color={muted ? 'textSecondary' : 'text'}
      numberOfLines={1}
      style={numeric && styles.numeric}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: Spacing.sm },
  head: { minHeight: 40, borderBottomWidth: StyleSheet.hairlineWidth },
  headCell: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cell: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, justifyContent: 'center', minWidth: 0 },
  muted: { opacity: 0.55 },
  actions: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: Spacing.sm,
  },
  hidden: { opacity: 0 },
  action: { width: 28, height: 28, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  empty: { padding: Spacing.xl },
  numeric: { fontVariant: ['tabular-nums'] },
});
