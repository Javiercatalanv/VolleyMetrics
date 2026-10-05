import { ChevronRight, MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatSets } from '@/lib/format';
import { matchResult, setsLost, setsWon } from '@/lib/stats';
import type { Match } from '@/types';

import { Badge } from './ui/feedback';
import { Card } from './ui/surfaces';
import { SwipeToDelete } from './ui/swipe-to-delete';
import { Text } from './ui/text';

export function MatchRow({
  match,
  onPress,
  onDelete,
  onSwipeOpen,
}: {
  match: Match;
  onPress: () => void;
  /** When set, the card can be swiped left to reveal a Delete action. */
  onDelete?: () => void;
  /** Lets the list close whichever row was open before this one. */
  onSwipeOpen?: (methods: SwipeableMethods) => void;
}) {
  const colors = useColors();
  const { t, formatDate } = useTranslation();
  const result = matchResult(match);

  return (
    <SwipeToDelete
      accessibilityLabel={`${formatDate(match.date, 'long')}, ${t('common.vs')} ${match.opponent}, ${t(
        `matches.${result}`,
      )} ${setsWon(match)}-${setsLost(match)}`}
      onPress={onPress}
      onDelete={onDelete}
      onSwipeOpen={onSwipeOpen}>
      <Card style={styles.row}>
        <View
          style={[
            styles.resultStripe,
            {
              backgroundColor:
                result === 'win' ? colors.win : result === 'loss' ? colors.loss : colors.borderStrong,
            },
          ]}
        />
        <View style={styles.body}>
          <View style={styles.topLine}>
            <Text variant="caption" color="textMuted">
              {formatDate(match.date)}
            </Text>
            <View style={styles.venue}>
              <MapPin size={IconSize.sm - 2} color={colors.textMuted} strokeWidth={2} />
              <Text variant="caption" color="textMuted">
                {t(`matches.venue.${match.venue}`)}
              </Text>
            </View>
          </View>

          <Text variant="heading" numberOfLines={1}>
            {match.opponent}
          </Text>

          <View style={styles.bottomLine}>
            <Badge label={`${t(`matches.${result}`)} ${setsWon(match)}-${setsLost(match)}`} tone={result} />
            <Text variant="label" color="textSecondary" numberOfLines={1} style={styles.sets}>
              {formatSets(match.sets)}
            </Text>
          </View>
        </View>
        <ChevronRight size={IconSize.lg} color={colors.textMuted} />
      </Card>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: 0, paddingRight: Spacing.md },
  // A colour stripe plus the W/L badge text: never colour alone.
  resultStripe: { width: 5, alignSelf: 'stretch' },
  body: { flex: 1, gap: 2, paddingVertical: Spacing.md },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  venue: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bottomLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  sets: { flex: 1, fontVariant: ['tabular-nums'] },
});
