import { Clock } from 'lucide-react-native';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import type { SanctionKind } from '@/types';

/**
 * The referee's cards as shown on court (FIVB Diagram 9): yellow; red; red
 * and yellow held together for an expulsion, shown apart for a
 * disqualification; a delay card carries a clock, since it's shown at the wrist.
 */
export function SanctionCards({ kind, size = 18 }: { kind: SanctionKind; size?: number }) {
  const colors = useColors();
  const card = (color: 'yellow' | 'red', style?: ViewStyle) => (
    <View
      style={[
        styles.card,
        {
          width: size * 0.7,
          height: size,
          borderRadius: size / 8,
          backgroundColor: color === 'yellow' ? colors.cardYellow : colors.cardRed,
          borderColor: color === 'yellow' ? colors.cardYellowEdge : colors.cardRed,
        },
        style,
      ]}
    />
  );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { height: size, gap: size / 4 }]}>
      {kind === 'warning' || kind === 'delayWarning' ? card('yellow') : null}
      {kind === 'penalty' || kind === 'delayPenalty' ? card('red') : null}
      {kind === 'expulsion' ? (
        // Together: the yellow tucked behind the red.
        <View style={{ width: size * 0.7 + size / 3, height: size }}>
          {card('yellow', { position: 'absolute', left: 0, top: 0 })}
          {card('red', { position: 'absolute', left: size / 3, top: 0 })}
        </View>
      ) : null}
      {kind === 'disqualification' ? (
        <>
          {card('red')}
          {card('yellow')}
        </>
      ) : null}
      {kind === 'delayWarning' || kind === 'delayPenalty' ? (
        <Clock size={size * 0.8} color={colors.textMuted} strokeWidth={2.25} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { borderWidth: 1 },
});
