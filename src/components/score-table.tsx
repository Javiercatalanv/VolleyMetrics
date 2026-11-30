import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatPercent } from '@/lib/format';
import { attackPoints, performanceScore, positiveReceptionPct, sumStats } from '@/lib/stats';
import type { Player, PlayerMatchStat } from '@/types';

import { Jersey } from './jersey';
import { Card, Divider, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

export interface ScoreRow {
  player: Player;
  stat: PlayerMatchStat;
}

/**
 * Each player's score, best first: receptions by grade (#, +, !, − with / and
 * errors), attack
 * points and aces, and the total they add up to (see `performanceScore`).
 */
export function ScoreTable({
  rows,
  footer,
  notes = true,
  style,
}: {
  rows: ScoreRow[];
  /** Shown instead of the table when there's nothing to score, or under it. */
  footer?: string;
  /** False for the bare table: no legend, no footnote, and nothing at all until someone scores. */
  notes?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const { t, locale } = useTranslation();

  const scored = rows
    .map((row) => ({ ...row, total: performanceScore(row.stat) }))
    .sort((a, b) => b.total - a.total || a.player.number - b.player.number);
  const team = sumStats(rows.map((r) => r.stat));
  const positive = positiveReceptionPct(team);

  const cols: [string, (s: PlayerMatchStat) => number][] = [
    ['#', (s) => s.receptionPerfect],
    ['+', (s) => s.receptionPositive],
    ['!', (s) => s.receptionOk],
    ['−', (s) => s.receptionNegative + s.receptionOver + s.receptionErrors],
    [t('score.col.attack'), (s) => attackPoints(s)],
    [t('score.col.aces'), (s) => s.aces],
  ];

  if (!notes && scored.length === 0) return null;

  return (
    <View style={style}>
      <SectionHeader title={t('score.title')} hint={notes ? t('score.hint') : undefined} />
      {scored.length === 0 ? (
        <Text variant="caption" color="textMuted">
          {footer ?? t('score.empty')}
        </Text>
      ) : (
        <>
          <Card tone="flat" padded={false}>
            <View style={[styles.row, styles.head]}>
              <Text variant="caption" color="textMuted" style={styles.player}>
                {t('score.col.player')}
              </Text>
              {cols.map(([label]) => (
                <Text key={label} variant="caption" color="textMuted" style={styles.cell}>
                  {label}
                </Text>
              ))}
              <Text variant="caption" color="textMuted" style={styles.total}>
                {t('score.col.total')}
              </Text>
            </View>
            {scored.map(({ player, stat, total }) => (
              <View key={player.id}>
                <Divider />
                <View
                  accessible
                  accessibilityLabel={`${player.number} ${player.name}: ${cols
                    .map(([label, value]) => `${label} ${value(stat)}`)
                    .join(', ')}. ${t('score.col.total')} ${total}`}
                  style={styles.row}>
                  <View style={[styles.player, styles.playerCell]}>
                    <Jersey number={player.number} size={24} />
                    <Text variant="label" numberOfLines={1} style={styles.flex}>
                      {player.name.split(' ')[0]}
                    </Text>
                  </View>
                  {cols.map(([label, value]) => (
                    <Text key={label} variant="label" color="textSecondary" style={styles.cell}>
                      {value(stat)}
                    </Text>
                  ))}
                  <Text
                    variant="subheading"
                    style={[
                      styles.total,
                      { color: total > 0 ? colors.win : total < 0 ? colors.loss : colors.text },
                    ]}>
                    {total > 0 ? `+${total}` : total}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
          {notes ? (
            <Text variant="caption" color="textMuted" style={styles.note}>
              {t('score.footnote', { pct: formatPercent(positive, locale) })}
              {footer ? ` ${footer}` : ''}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  head: { paddingVertical: Spacing.xs },
  player: { flex: 1, minWidth: 0 },
  playerCell: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  cell: { width: 30, textAlign: 'center', fontVariant: ['tabular-nums'] },
  total: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  note: { marginTop: Spacing.sm },
});
