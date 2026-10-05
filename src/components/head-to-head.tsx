import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTranslation } from '@/i18n';
import { Spacing } from '@/constants/theme';
import { headToHead } from '@/lib/stats';
import type { Match } from '@/types';

import { Badge } from './ui/feedback';
import { Card, Divider, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

const SHOWN = 8;

/** Our record against each opponent faced, most played first. */
export function HeadToHead({
  matches,
  style,
}: {
  matches: Match[];
  style?: StyleProp<ViewStyle>;
}) {
  const { t, formatDate } = useTranslation();
  const records = headToHead(matches).slice(0, SHOWN);
  if (records.length === 0) return null;

  return (
    <View style={style}>
      <SectionHeader title={t('h2h.title')} hint={t('h2h.hint')} />
      <Card tone="flat" padded={false}>
        {records.map((r, index) => {
          const diff = r.pointsFor - r.pointsAgainst;
          const tone = r.wins > r.losses ? 'win' : r.losses > r.wins ? 'loss' : 'neutral';
          const record = `${r.wins}-${r.losses}${r.draws > 0 ? `-${r.draws}` : ''}`;
          const detail = t('h2h.detail', {
            sets: `${r.setsWon}–${r.setsLost}`,
            diff: `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff)}`,
          });
          return (
            <View key={r.opponent}>
              {index > 0 ? <Divider /> : null}
              <View
                accessible
                accessibilityLabel={`${r.opponent}: ${t('h2h.record')} ${record}. ${detail}. ${formatDate(r.lastDate)}`}
                style={styles.row}>
                <View style={styles.name}>
                  <Text variant="subheading" numberOfLines={1}>
                    {r.opponent}
                  </Text>
                  <Text variant="caption" color="textMuted" numberOfLines={1}>
                    {detail} · {formatDate(r.lastDate)}
                  </Text>
                </View>
                <Badge label={record} tone={tone} />
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  name: { flex: 1, gap: 1 },
});
