import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import type { Player } from '@/types';

import { Jersey } from './jersey';
import { Text } from './ui/text';

/**
 * Our players as tappable chips, jersey first — for crediting a point or naming
 * who made an error. The Libero wears the dark jersey, as on the court.
 */
export function PlayerChips({
  players,
  selectedId,
  liberoId,
  disabled,
  onPress,
}: {
  players: Player[];
  selectedId?: string;
  liberoId?: string;
  disabled?: boolean;
  onPress: (player: Player) => void;
}) {
  const colors = useColors();

  return (
    <View style={styles.chips}>
      {players.map((player) => {
        const selected = selectedId === player.id;
        return (
          <Pressable
            key={player.id}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !!disabled }}
            accessibilityLabel={`${player.number} ${player.name}`}
            disabled={disabled}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onPress(player);
            }}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
              disabled && styles.disabled,
              pressed && styles.pressed,
            ]}>
            <Jersey
              number={player.number}
              size={26}
              tone={selected ? 'primary' : player.id === liberoId ? 'accent' : 'default'}
            />
            <Text
              variant="label"
              numberOfLines={1}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {player.name.split(' ')[0]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.sm,
    paddingRight: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
