import { ArrowDown, ArrowUp, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { DButton, T } from './ui';

export interface Column<Row> {
  key: string;
  label: string;
  /** Share of the spare width; ignored when `width` is set. */
  flex?: number;
  width?: number;
  align?: 'left' | 'right';
  render: (row: Row) => ReactNode;
  /** Makes the column sortable by clicking its heading. */
  sortValue?: (row: Row) => number | string;
  /** The column's total, under the last row. */
  total?: string;
}

export interface RowAction<Row> {
  icon: LucideIcon;
  label: string;
  danger?: boolean;
  onPress: (row: Row) => void;
}

/**
 * The desktop's list: one dense row per record, the columns a coach compares
 * down the page, sorted by a click on a heading. A click on a row picks it; its
 * actions (delete…) show on hover, and stay reachable for screen readers. Too
 * narrow for its columns, it scrolls sideways instead of cutting them.
 */
export function DataTable<Row>({
  columns,
  rows,
  keyOf,
  rowLabel,
  rowHeight = 36,
  selectedKey,
  onRowPress,
  actions,
  initialSort,
  muted,
  empty,
  minWidth = 0,
}: {
  columns: Column<Row>[];
  rows: Row[];
  keyOf: (row: Row) => string;
  /** What a screen reader says for the row. */
  rowLabel: (row: Row) => string;
  rowHeight?: number;
  /** The row shown in the pane beside the table. */
  selectedKey?: string;
  onRowPress?: (row: Row) => void;
  actions?: RowAction<Row>[];
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  /** Rows drawn at reduced emphasis, like inactive players. */
  muted?: (row: Row) => boolean;
  empty?: string;
  minWidth?: number;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const [sort, setSort] = useState(initialSort);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const actionsWidth = (actions?.length ?? 0) * 30;
  const hasTotals = rows.length > 0 && columns.some((c) => c.total !== undefined);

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
        const order = typeof x === 'number' && typeof y === 'number' ? (x === y ? 0 : x - y) : String(x).localeCompare(String(y));
        return order * sign || a.index - b.index;
      })
      .map(({ row }) => row);
  }, [rows, columns, sort]);

  const toggle = (column: Column<Row>) => {
    if (!column.sortValue) return;
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : // Numbers read best biggest first; words, A to Z.
          { key: column.key, direction: column.align === 'right' ? 'desc' : 'asc' },
    );
  };

  const cellStyle = (column: Column<Row>): ViewStyle => ({
    ...(column.width ? { width: column.width } : { flex: column.flex ?? 1 }),
    alignItems: column.align === 'right' ? 'flex-end' : 'flex-start',
  });

  const table = (
    <View style={width > 0 ? { width: Math.max(width, minWidth) } : undefined}>
      <View style={[styles.row, styles.head, { borderColor: colors.borderStrong }]}>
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
                  <T
                    size={12}
                    weight="semibold"
                    numberOfLines={1}
                    color={active || (hovered && column.sortValue) ? 'text' : 'textMuted'}>
                    {column.label}
                  </T>
                  {active ? <Arrow size={11} color={colors.text} strokeWidth={2.75} /> : null}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {sorted.length === 0 && empty ? (
        <T color="textMuted" style={styles.empty}>
          {empty}
        </T>
      ) : null}

      {sorted.map((row, index) => {
        const key = keyOf(row);
        const hovered = hoveredKey === key;
        const selected = selectedKey === key;
        const hover = {
          onHoverIn: () => setHoveredKey(key),
          onHoverOut: () => setHoveredKey((current) => (current === key ? null : current)),
        };
        return (
          // The actions sit beside the row's button, not inside it: a button can't hold buttons.
          <View
            key={key}
            style={[
              (index < sorted.length - 1 || hasTotals) && { borderBottomWidth: 1, borderColor: colors.border },
              selected
                ? { backgroundColor: colors.selected }
                : hovered && { backgroundColor: colors.surfaceAlt },
            ]}>
            <Pressable
              {...hover}
              accessibilityRole={onRowPress ? 'button' : undefined}
              accessibilityLabel={rowLabel(row)}
              accessibilityState={onRowPress ? { selected } : undefined}
              accessibilityActions={actions?.map((a) => ({ name: a.label, label: a.label }))}
              onAccessibilityAction={(event) =>
                actions?.find((a) => a.label === event.nativeEvent.actionName)?.onPress(row)
              }
              disabled={!onRowPress}
              onPress={() => onRowPress?.(row)}
              style={[styles.row, { height: rowHeight }]}>
              {columns.map((column) => (
                <View key={column.key} style={[styles.cell, cellStyle(column), muted?.(row) && styles.muted]}>
                  {column.render(row)}
                </View>
              ))}
            </Pressable>
            {actions ? (
              <Pressable
                {...hover}
                accessibilityLabel={t('desktop.rowActions')}
                style={[
                  styles.actions,
                  { width: actionsWidth + 8, backgroundColor: selected ? colors.selected : colors.surfaceAlt },
                  !hovered && styles.hidden,
                ]}>
                {actions.map((action) => (
                  <DButton
                    key={action.label}
                    label={action.label}
                    icon={action.icon}
                    danger={action.danger}
                    iconOnly
                    small
                    variant="plain"
                    onPress={() => action.onPress(row)}
                  />
                ))}
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {hasTotals ? (
        <View style={[styles.row, { height: rowHeight }]}>
          {columns.map((column) => (
            <View key={column.key} style={[styles.cell, cellStyle(column)]}>
              <T weight="semibold" numberOfLines={1}>
                {column.total ?? ''}
              </T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && width < minWidth ? <ScrollView horizontal>{table}</ScrollView> : table}
    </View>
  );
}

/** A plain table cell: one line; zeroes and dashes step back so the figures stand out. */
export function Cell({
  children,
  strong,
  secondary,
}: {
  children: string | number;
  strong?: boolean;
  secondary?: boolean;
}) {
  const nothing = children === 0 || children === '0' || children === '—';
  return (
    <T
      size={strong ? 15 : 13}
      weight={strong ? 'semibold' : 'regular'}
      color={nothing ? 'textMuted' : secondary ? 'textSecondary' : 'text'}
      numberOfLines={1}>
      {children}
    </T>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  head: { height: 32, borderBottomWidth: 1 },
  headCell: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cell: { paddingHorizontal: 8, justifyContent: 'center', minWidth: 0, overflow: 'hidden' },
  muted: { opacity: 0.6 },
  actions: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    paddingRight: 4,
  },
  hidden: { opacity: 0 },
  empty: { paddingVertical: 20, paddingHorizontal: 8 },
});
