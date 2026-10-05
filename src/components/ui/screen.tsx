import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, WideContentWidth, useSidePadding } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

export interface ScreenProps {
  children: ReactNode;
  /** Adds the top safe-area inset. Screens inside a native header don't need it. */
  edges?: { top?: boolean; bottom?: boolean };
  scroll?: boolean;
  /** Extra bottom padding so content clears a floating bar. */
  bottomInset?: number;
  /** Lifts the reading measure for screens that lay out in two columns (see `Columns`). */
  wide?: boolean;
  contentStyle?: ViewStyle;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({
  children,
  edges = { top: true, bottom: true },
  scroll = true,
  bottomInset = 0,
  wide = false,
  contentStyle,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const side = useSidePadding();
  const measure: ViewStyle = { maxWidth: wide ? WideContentWidth : MaxContentWidth };

  const padding: ViewStyle = {
    paddingTop: edges.top ? insets.top + Spacing.sm : Spacing.sm,
    // Safe-area bottom keeps CTAs clear of the gesture bar.
    paddingBottom: (edges.bottom ? insets.bottom : 0) + bottomInset + Spacing.xl,
    paddingHorizontal: side,
  };

  if (!scroll) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }, padding]}>
        <View style={[styles.constrain, measure, styles.root, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={padding}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}>
      <View style={[styles.constrain, measure, contentStyle]}>{children}</View>
    </ScrollView>
  );
}

export { RefreshControl };

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Keeps line length readable on tablets instead of running edge to edge.
  constrain: { width: '100%', alignSelf: 'center' },
});
