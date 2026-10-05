import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useColors, useScheme } from '@/hooks/use-theme';

import { Text } from './text';

export interface CardProps extends ViewProps {
  /** `flat` sits on the background; `raised` lifts off it. */
  tone?: 'flat' | 'raised' | 'accent';
  padded?: boolean;
}

export function Card({ tone = 'raised', padded = true, style, ...rest }: CardProps) {
  const colors = useColors();
  const scheme = useScheme();

  const toneStyle: ViewStyle =
    tone === 'accent'
      ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
      : { backgroundColor: colors.surface, borderColor: colors.border };

  return (
    <View
      {...rest}
      style={[
        styles.card,
        toneStyle,
        padded && { padding: Spacing.lg },
        // Elevation reads as shadow in light mode and as a lighter surface in dark.
        tone === 'raised' && scheme === 'light' && styles.shadow,
        style,
      ]}
    />
  );
}

export function SectionHeader({
  title,
  action,
  hint,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderText}>
        <Text variant="label" color="textMuted" uppercase>
          {title}
        </Text>
        {hint ? (
          <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
            {hint}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function Divider() {
  const colors = useColors();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  sectionHeaderText: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, width: '100%' },
});
