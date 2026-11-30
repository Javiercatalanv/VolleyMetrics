import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatPercent } from '@/lib/format';
import type { Rally } from '@/lib/rallies';
import { receptionStats, serveStats, serversAndReceivers } from '@/lib/skill-stats';
import type { Player } from '@/types';

import { Jersey } from './jersey';
import { StatTile } from './stat-tile';
import { Card, Divider, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

const decimal = (value: number | null, locale: string) =>
  value === null ? '—' : value.toLocaleString(locale, { maximumFractionDigits: 1 });

/**
 * Serve and reception the Data Volley way, from a match's rallies: the team's
 * efficiency and ratios, then each player's serve (Tot · Err · Pts · Eff) and
 * reception (Tot · Err · Pos% · Exc%).
 */
export function SkillStats({
  rallies,
  playerById,
  style,
}: {
  rallies: Rally[];
  playerById: Map<string, Player>;
  style?: StyleProp<ViewStyle>;
}) {
  const { t, locale } = useTranslation();
  const serve = serveStats(rallies);
  const reception = receptionStats(rallies);
  const pct = (value: number | null) => formatPercent(value, locale);

  const rows = [...serversAndReceivers(rallies)]
    .flatMap((id) => {
      const player = playerById.get(id);
      return player ? [{ player, serve: serveStats(rallies, 'us', id), reception: receptionStats(rallies, 'us', id) }] : [];
    })
    .sort((a, b) => a.player.number - b.player.number);

  const columns = [
    { group: 'serve', label: t('skill.col.total'), value: (r: (typeof rows)[number]) => String(r.serve.total) },
    { group: 'serve', label: t('skill.col.errors'), value: (r: (typeof rows)[number]) => String(r.serve.errors) },
    { group: 'serve', label: t('skill.col.points'), value: (r: (typeof rows)[number]) => String(r.serve.aces) },
    { group: 'serve', label: t('skill.col.efficiency'), value: (r: (typeof rows)[number]) => pct(r.serve.efficiency), wide: true },
    { group: 'reception', label: t('skill.col.total'), value: (r: (typeof rows)[number]) => String(r.reception.total) },
    { group: 'reception', label: t('skill.col.errors'), value: (r: (typeof rows)[number]) => String(r.reception.errors) },
    { group: 'reception', label: t('skill.col.positive'), value: (r: (typeof rows)[number]) => pct(r.reception.positivePct), wide: true },
    { group: 'reception', label: t('skill.col.perfect'), value: (r: (typeof rows)[number]) => pct(r.reception.perfectPct), wide: true },
  ];
  const serveColumns = columns.filter((c) => c.group === 'serve');
  const receptionColumns = columns.filter((c) => c.group === 'reception');
  const width = (wide?: boolean) => (wide ? styles.wideCell : styles.cell);

  if (serve.total === 0 && reception.total === 0) {
    return (
      <View style={style}>
        <SectionHeader title={t('skill.title')} hint={t('skill.hint')} />
        <Text variant="caption" color="textMuted">
          {t('skill.empty')}
        </Text>
      </View>
    );
  }

  return (
    <View style={style}>
      <SectionHeader title={t('skill.title')} hint={t('skill.hint')} />
      <View style={styles.tiles}>
        <StatTile label={t('skill.serveEfficiency')} value={pct(serve.efficiency)} style={styles.tile} />
        <StatTile label={t('skill.perBreakpoint')} value={decimal(serve.perBreakpoint, locale)} style={styles.tile} />
        <StatTile label={t('skill.positivePct')} value={pct(reception.positivePct)} style={styles.tile} />
        <StatTile label={t('skill.perfectPct')} value={pct(reception.perfectPct)} style={styles.tile} />
        <StatTile label={t('skill.average')} value={decimal(reception.average, locale)} style={styles.tile} />
        <StatTile label={t('skill.perSideout')} value={decimal(reception.perSideout, locale)} style={styles.tile} />
      </View>

      {rows.length > 0 ? (
        <Card tone="flat" padded={false} style={styles.table}>
          <View style={[styles.row, styles.head]}>
            <View style={styles.player} />
            <Text variant="caption" color="textMuted" style={[styles.group, { width: groupWidth(serveColumns) }]}>
              {t('skill.serve')}
            </Text>
            <Text variant="caption" color="textMuted" style={[styles.group, { width: groupWidth(receptionColumns) }]}>
              {t('skill.reception')}
            </Text>
          </View>
          <View style={[styles.row, styles.head]}>
            <View style={styles.player} />
            {columns.map((c, i) => (
              <Text key={i} variant="caption" color="textMuted" style={width(c.wide)}>
                {c.label}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row.player.id}>
              <Divider />
              <View
                accessible
                accessibilityLabel={`${row.player.number} ${row.player.name}. ${t('skill.serve')}: ${serveColumns
                  .map((c) => `${c.label} ${c.value(row)}`)
                  .join(', ')}. ${t('skill.reception')}: ${receptionColumns
                  .map((c) => `${c.label} ${c.value(row)}`)
                  .join(', ')}`}
                style={styles.row}>
                <View style={[styles.player, styles.playerCell]}>
                  <Jersey number={row.player.number} size={24} />
                  <Text variant="label" numberOfLines={1} style={styles.flex}>
                    {row.player.name.split(' ')[0]}
                  </Text>
                </View>
                {columns.map((c, i) => (
                  <Text key={i} variant="label" color="textSecondary" style={width(c.wide)}>
                    {c.value(row)}
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </Card>
      ) : null}
      <Text variant="caption" color="textMuted" style={styles.note}>
        {t('skill.footnote')}
      </Text>
    </View>
  );
}

const CELL = 26;
const WIDE_CELL = 36;
const GAP = Spacing.xs;
const groupWidth = (cols: { wide?: boolean }[]) =>
  cols.reduce((sum, c) => sum + (c.wide ? WIDE_CELL : CELL), 0) + GAP * (cols.length - 1);

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  // Two to a row on a phone: their labels are longer than the team totals'.
  tile: { minWidth: 140 },
  table: { marginTop: Spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  head: { paddingVertical: Spacing.xs },
  group: { textAlign: 'center' },
  player: { flex: 1, minWidth: 0 },
  playerCell: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  cell: { width: CELL, textAlign: 'center', fontVariant: ['tabular-nums'] },
  wideCell: { width: WIDE_CELL, textAlign: 'center', fontVariant: ['tabular-nums'] },
  note: { marginTop: Spacing.sm },
});
