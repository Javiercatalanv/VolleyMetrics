import { ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { positionLabels } from '@/lib/positions';
import type { Player } from '@/types';

import { Badge } from './ui/feedback';
import { Jersey } from './jersey';
import { Card } from './ui/surfaces';
import { SwipeToDelete } from './ui/swipe-to-delete';
import { Text } from './ui/text';

export function PlayerRow({
  player,
  subtitle,
  onPress,
  onDelete,
  onSwipeOpen,
}: {
  player: Player;
  subtitle?: string;
  onPress: () => void;
  /** When set, the card can be swiped left to reveal a Delete action. */
  onDelete?: () => void;
  /** Lets the list close whichever row was open before this one. */
  onSwipeOpen?: (methods: SwipeableMethods) => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();

  return (
    <SwipeToDelete
      accessibilityLabel={`${t('team.number')} ${player.number}, ${player.name}, ${positionLabels(
        t,
        player.positions,
      )}${player.active ? '' : `, ${t('team.inactive')}`}`}
      onPress={onPress}
      onDelete={onDelete}
      onSwipeOpen={onSwipeOpen}>
      <Card style={[styles.row, !player.active && styles.inactive]}>
        <Jersey number={player.number} />
        <View style={styles.body}>
          <Text variant="subheading" numberOfLines={1}>
            {player.name}
          </Text>
          <Text variant="label" color="textSecondary" numberOfLines={1}>
            {positionLabels(t, player.positions)}
          </Text>
          {subtitle ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {!player.active ? <Badge label={t('team.inactive')} tone="neutral" /> : null}
        <ChevronRight size={IconSize.lg} color={colors.textMuted} />
      </Card>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  // Reduced emphasis, but still fully readable and tappable.
  inactive: { opacity: 0.65 },
  body: { flex: 1, gap: 1 },
});
