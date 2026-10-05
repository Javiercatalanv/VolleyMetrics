import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatPercent } from '@/lib/format';
import { OUR_ERRORS, THEIR_PLAY, sumCauses, type LostPoints } from '@/lib/stats';
import { LOSS_CAUSES, type LossCause } from '@/types';

import { BarList } from './charts/bar-list';
import { Card, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

const GROUPS: { title: TranslationKey; causes: LossCause[] }[] = [
  { title: 'live.group.theirPlay', causes: THEIR_PLAY },
  { title: 'live.group.ourErrors', causes: OUR_ERRORS },
];

/**
 * How the opponent won their points: their own play (attack, block, serve) or
 * our errors, cause by cause, each with its share. `unrecorded` adds the points
 * no cause accounts for, so a match's rows add up to their score.
 */
export function LostPointSources({
  lost,
  unrecorded = 0,
  style,
}: {
  lost: LostPoints;
  unrecorded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { t, locale } = useTranslation();

  const total = sumCauses(lost) + unrecorded;
  if (total === 0) return null;
  // One scale for every bar, so their play and our errors compare at a glance.
  const max = Math.max(unrecorded, ...Object.values(lost), 1);
  // Only the biggest cause of all stands out — never the points nobody recorded.
  const top = LOSS_CAUSES.reduce((best, cause) => (lost[cause] > lost[best] ? cause : best));
  const share = (count: number) =>
    t('stats.sourceShare', { count, percent: formatPercent(count / total, locale) });

  return (
    <View style={style}>
      <SectionHeader title={t('stats.lostSources')} />
      <Card tone="flat" style={styles.card}>
        {GROUPS.map(({ title, causes }) => {
          const count = sumCauses(lost, causes);
          if (count === 0) return null;
          return (
            <View key={title} style={styles.group}>
              <Text variant="label" color="textMuted" uppercase>
                {t('stats.groupTotal', {
                  group: t(title),
                  count,
                  percent: formatPercent(count / total, locale),
                })}
              </Text>
              <BarList
                max={max}
                highlight={top}
                emptyLabel=""
                data={causes
                  .filter((cause) => lost[cause] > 0)
                  .map((cause) => ({
                    id: cause,
                    label: t(`cause.${cause}`),
                    value: lost[cause],
                    display: share(lost[cause]),
                  }))}
              />
            </View>
          );
        })}
        {unrecorded > 0 ? (
          <BarList
            max={max}
            highlight={null}
            emptyLabel=""
            data={[
              {
                id: 'unrecorded',
                label: t('stats.source.unrecorded'),
                value: unrecorded,
                display: share(unrecorded),
              },
            ]}
          />
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.xl },
  group: { gap: Spacing.md },
});
