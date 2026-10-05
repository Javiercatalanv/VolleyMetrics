import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useWideLayout } from '@/constants/layout';
import { Spacing } from '@/constants/theme';

/**
 * Two columns side by side once the screen is wide enough — a phone on its
 * side, or a tablet — and one after the other otherwise, `start` first. Pair
 * with `<Screen wide>` so the columns get the room. With nothing for `end`,
 * `start` keeps the whole width.
 */
export function Columns({ start, end }: { start: ReactNode; end?: ReactNode }) {
  const wide = useWideLayout();
  if (!wide || !end) {
    return (
      <>
        {start}
        {end}
      </>
    );
  }
  return (
    <View style={styles.row}>
      <View style={styles.column}>{start}</View>
      <View style={styles.column}>{end}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xl },
  // minWidth 0 lets long text wrap inside the column instead of pushing it wider.
  column: { flex: 1, minWidth: 0 },
});
