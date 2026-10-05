import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { BACK_ROW, FRONT_ROW } from '@/lib/rotation';

import { Text } from './ui/text';

/**
 * Half a volleyball court. Facing up (the default) it is seen from the team's own
 * side, net at the top: 4-3-2 across the front row, 5-6-1 across the back.
 * Facing down it is the far half of a full court, as seen from across the net:
 * the net runs along the bottom and left and right swap, so the front row reads
 * 2-3-4 and the back row 1-6-5. Each cell's content is up to the caller; the
 * court draws the lines, the position numbers and the highlight.
 */
export function Court({
  renderSlot,
  slotLabel,
  highlight,
  selected,
  onPressSlot,
  facing = 'up',
  net = true,
  style,
}: {
  /** Content for a position. `index` is 0 for position 1 … 5 for position 6. */
  renderSlot: (index: number) => ReactNode;
  /** Spoken description of a position's content. */
  slotLabel?: (index: number) => string;
  /** The position drawn in the brand colour — the server, when showing a rotation. */
  highlight?: number;
  /** The position being edited. */
  selected?: number | null;
  onPressSlot?: (index: number) => void;
  /** Which way the team faces the net on screen. */
  facing?: 'up' | 'down';
  /** Draw the net on the side the team faces. Off when a neighbouring court already has it. */
  net?: boolean;
  style?: ViewStyle;
}) {
  const colors = useColors();
  const { t } = useTranslation();

  const cell = (position: number) => {
    const index = position - 1;
    const isHighlight = highlight === index;
    const isSelected = selected === index;
    const label = `${t('rotation.position', { n: position })}${slotLabel ? `: ${slotLabel(index)}` : ''}`;

    const style = [
      styles.cell,
      {
        backgroundColor: isHighlight ? colors.primarySoft : colors.surface,
        borderColor: isSelected ? colors.primary : isHighlight ? colors.primary : colors.border,
        borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
      },
    ];
    const body = (
      <>
        <Text variant="caption" color={isHighlight ? 'primaryTint' : 'textMuted'} style={styles.position}>
          {position}
        </Text>
        {renderSlot(index)}
      </>
    );

    return onPressSlot ? (
      <Pressable
        key={position}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={label}
        onPress={() => onPressSlot(index)}
        style={({ pressed }) => [...style, pressed && styles.pressed]}>
        {body}
      </Pressable>
    ) : (
      <View key={position} accessible accessibilityLabel={label} style={style}>
        {body}
      </View>
    );
  };

  const up = facing === 'up';
  const front = <View style={styles.row}>{(up ? FRONT_ROW : [...FRONT_ROW].reverse()).map(cell)}</View>;
  const back = <View style={styles.row}>{(up ? BACK_ROW : [...BACK_ROW].reverse()).map(cell)}</View>;
  // The attack line always sits between the rows, nearer the net.
  const attackLine = <View style={[styles.attackLine, { backgroundColor: colors.borderStrong }]} />;
  const netBar = net ? (
    <View
      style={[styles.net, up ? styles.netTop : styles.netBottom, { backgroundColor: colors.text }]}
      accessibilityElementsHidden>
      <Text variant="caption" uppercase style={[styles.netLabel, { color: colors.background }]}>
        {t('rotation.net')}
      </Text>
    </View>
  ) : null;

  return (
    <View
      style={[styles.court, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }, style]}>
      {up ? (
        <>
          {netBar}
          {front}
          {attackLine}
          {back}
        </>
      ) : (
        <>
          {back}
          {attackLine}
          {front}
          {netBar}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  court: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.sm,
    gap: Spacing.sm,
    overflow: 'hidden',
  },
  // Full-bleed across the card's edge, flush with the side the team faces.
  net: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -Spacing.sm,
  },
  netTop: { marginTop: -Spacing.sm },
  netBottom: { marginBottom: -Spacing.sm },
  netLabel: { fontSize: 10, lineHeight: 12, letterSpacing: 2 },
  row: { flexDirection: 'row', gap: Spacing.sm },
  attackLine: { height: 2, borderRadius: 1, opacity: 0.8 },
  cell: {
    flex: 1,
    minHeight: 84,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xs,
    gap: 2,
  },
  position: { position: 'absolute', top: 4, left: 8, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },
});
