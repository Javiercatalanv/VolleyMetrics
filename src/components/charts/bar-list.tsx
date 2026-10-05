import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from '../ui/text';

export interface BarDatum {
  id: string;
  label: string;
  /** Pre-formatted for display; `value` drives the bar length. */
  display: string;
  value: number;
  /** Optional leading element, e.g. a jersey number. */
  leading?: React.ReactNode;
}

/**
 * Horizontal bars rather than vertical columns: on a phone the category labels
 * stay horizontal and readable, and the list grows downward instead of cramping.
 * Values are labelled directly on each row, so the chart is legible without colour.
 */
export function BarList({
  data,
  emptyLabel,
  max: sharedMax,
  highlight,
}: {
  data: BarDatum[];
  emptyLabel: string;
  /** The value of a full bar, when several lists should share one scale. */
  max?: number;
  /** Which row gets the brand fill: the first one unless said otherwise; null for none. */
  highlight?: string | null;
}) {
  const colors = useColors();
  const max = sharedMax ?? Math.max(...data.map((d) => Math.abs(d.value)), 1);

  if (data.length === 0) {
    return (
      <Text variant="body" color="textMuted" style={styles.empty}>
        {emptyLabel}
      </Text>
    );
  }

  return (
    <View style={styles.list}>
      {data.map((datum, index) => {
        const ratio = Math.max(0.02, Math.abs(datum.value) / max);
        return (
          <View
            key={datum.id}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${index + 1}. ${datum.label}: ${datum.display}`}
            style={styles.row}>
            <View style={styles.rowHeader}>
              {datum.leading}
              <Text variant="bodyStrong" numberOfLines={1} style={styles.rowLabel}>
                {datum.label}
              </Text>
              <Text variant="subheading" style={styles.rowValue}>
                {datum.display}
              </Text>
            </View>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
              <View
                style={[
                  styles.fill,
                  {
                    // Rank 1 gets the brand fill; the rest recede to a muted tint.
                    backgroundColor: (highlight === undefined ? index === 0 : datum.id === highlight)
                      ? colors.primary
                      : colors.borderStrong,
                    width: `${ratio * 100}%`,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  row: { gap: Spacing.xs },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowLabel: { flex: 1 },
  rowValue: { fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: Radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radius.pill },
  empty: { paddingVertical: Spacing.lg },
});
