import { StyleSheet, type ViewStyle } from 'react-native';

import { Spacing, type ColorName } from '@/constants/theme';

import { Card } from './ui/surfaces';
import { Text } from './ui/text';

export function StatTile({
  label,
  value,
  hint,
  valueColor = 'text',
  style,
}: {
  label: string;
  value: string;
  hint?: string;
  valueColor?: ColorName;
  style?: ViewStyle;
}) {
  return (
    <Card
      tone="flat"
      style={[styles.tile, style]}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}>
      <Text variant="label" color="textMuted" uppercase numberOfLines={1}>
        {label}
      </Text>
      <Text variant="stat" color={valueColor} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? (
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 96, gap: 2, padding: Spacing.md },
});
