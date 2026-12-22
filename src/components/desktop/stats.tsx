import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatEfficiency, formatPercent, shortDate, signed } from '@/lib/format';
import {
  TREND_METRICS,
  aggregateByPlayer,
  headToHead,
  hittingPct,
  lostPoints,
  performanceScore,
  pointSources,
  points,
  positiveReceptionPct,
  receptionPct,
  servePct,
  sumCauses,
  sumStats,
  totalErrors,
  totalSources,
  trendValue,
  type OpponentRecord,
  type PlayerAggregate,
  type StatTotals,
  type TrendMetric,
} from '@/lib/stats';
import { useCategoryMatches, useTeamStore } from '@/store/useTeamStore';
import type { Match } from '@/types';

import { Cell, DataTable, type Column } from './data-table';
import { LostCauses, PointsTitle } from './point-shares';
import { EmptyPane, Fact, Key, Meter, PageBar, PlayerName, Segmented, Select, T, Title, useSideBySide } from './ui';

const ALL = 'all';

/**
 * The season's numbers: how the team (or one player) moved match by match, every
 * player against every figure in one table, and where both sides' points came from.
 */
export function DesktopStats() {
  const colors = useColors();
  const sideBySide = useSideBySide();
  const { t } = useTranslation();
  const matches = useCategoryMatches();
  // Ranked from this squad's matches; anyone who played in them counts.
  const players = useTeamStore((s) => s.players);

  const [picked, setPicked] = useState(ALL);
  const aggregates = useMemo(
    () => aggregateByPlayer(matches, players).filter((a) => a.matchesPlayed > 0),
    [matches, players],
  );
  // A player picked in another squad may not have played in this one.
  const player = aggregates.find((a) => a.player.id === picked);
  const playerId = player?.player.id;

  if (!matches.some((m) => m.stats.length > 0 || (m.opponentErrors ?? 0) > 0)) {
    return (
      <View style={[styles.page, { backgroundColor: colors.background }]}>
        <PageBar title={t('stats.title')} />
        <EmptyPane title={t('stats.empty')} body={t('stats.emptyBody')} />
      </View>
    );
  }

  const main = (
    <View style={styles.main}>
      <Trend matches={matches} playerId={playerId} />
      <PlayerMatrix
        aggregates={aggregates}
        selectedId={playerId}
        onPick={(id) => setPicked(id === playerId ? ALL : id)}
      />
    </View>
  );
  const side = (
    <View style={styles.side}>
      {player ? <PlayerTotals aggregate={player} /> : <Sources matches={matches} />}
      <Rivals matches={matches} />
    </View>
  );

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <PageBar title={t('stats.title')}>
        <Select
          label={t('stats.filterPlayer')}
          width={190}
          value={playerId ?? ALL}
          onChange={setPicked}
          options={[
            { value: ALL, label: t('desktop.wholeTeam') },
            ...aggregates.map((a) => ({ value: a.player.id, label: `${a.player.number} ${a.player.name}` })),
          ]}
        />
      </PageBar>
      {sideBySide ? (
        <View style={styles.panes}>
          <ScrollView style={styles.flex}>{main}</ScrollView>
          <ScrollView style={[styles.aside, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {side}
          </ScrollView>
        </View>
      ) : (
        <ScrollView>
          {main}
          <View style={{ backgroundColor: colors.surface }}>{side}</View>
        </ScrollView>
      )}
    </View>
  );
}

const PLOT = 104;
const TOP = 34;
const TICK_WIDTH = 84;

/** One figure across the season, each match with its value on it. */
function Trend({ matches, playerId }: { matches: Match[]; playerId?: string }) {
  const colors = useColors();
  const { t, locale } = useTranslation();
  const [metric, setMetric] = useState<TrendMetric>('points');
  const [width, setWidth] = useState(0);

  const all = useMemo(
    () =>
      // Oldest first so the season reads left to right.
      [...matches]
        .filter((m) => m.stats.length > 0)
        .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
        .flatMap((match) => {
          const lines = playerId ? match.stats.filter((s) => s.playerId === playerId) : match.stats;
          const value = lines.length > 0 ? trendValue(lines, metric) : null;
          return value === null ? [] : [{ match, value }];
        }),
    [matches, playerId, metric],
  );
  const data = all.slice(-Math.max(2, Math.floor(width / TICK_WIDTH)));

  const max = Math.max(...data.map((d) => d.value));
  const min = Math.min(...data.map((d) => d.value));
  const step = width / Math.max(1, data.length);
  const x = (index: number) => step * (index + 0.5);
  // A flat season runs through the middle.
  const y = (value: number) => TOP + (max === min ? PLOT / 2 : ((max - value) / (max - min)) * PLOT);
  const show = (value: number) => 
    metric === 'points' || metric === 'errors'
      ? String(value)
      : metric === 'hittingPct'
        ? formatEfficiency(value / 100)
        : `${value}%`;

  return (
    <View>
      <View style={styles.titleRow}>
        <Title>{t('stats.trend')}</Title>
        <Segmented<TrendMetric>
          label={t('stats.trend')}
          value={metric}
          onChange={setMetric}
          options={TREND_METRICS.map((m) => ({
            value: m,
            label: m === 'servePct' ? t('desktop.serveInPlay') : t(`stat.${m}`),
          }))}
        />
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${t(`stat.${metric}`)}. ${data
          .map((d) => `${shortDate(d.match.date, locale)}, ${d.match.opponent}: ${show(d.value)}`)
          .join('. ')}`}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.plot}>
        {all.length < 2 ? (
          <T color="textMuted">{t('stats.noChartData')}</T>
        ) : width > 0 ? (
          <>
            <Svg width={width} height={TOP + PLOT + 12} style={StyleSheet.absoluteFill}>
              {[0, 0.5, 1].map((at) => (
                <Line
                  key={at}
                  x1={0}
                  x2={width}
                  y1={TOP + PLOT * at}
                  y2={TOP + PLOT * at}
                  stroke={colors.border}
                  strokeWidth={1}
                />
              ))}
              <Path
                d={data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(d.value)}`).join(' ')}
                stroke={colors.primary}
                strokeWidth={2.5}
                strokeLinejoin="round"
                fill="none"
              />
              {data.map((d, i) => (
                <Circle
                  key={d.match.id}
                  cx={x(i)}
                  cy={y(d.value)}
                  r={4}
                  fill={colors.background}
                  stroke={colors.primary}
                  strokeWidth={2.5}
                />
              ))}
            </Svg>
            {data.map((d, i) => {
              // In a dip the line runs above the point, so its value goes below.
              const dip = i > 0 && i < data.length - 1 && d.value < data[i - 1].value && d.value < data[i + 1].value;
              return (
                <View key={d.match.id} style={[styles.tick, { left: x(i) - step / 2, width: step }]}>
                  <T size={17} weight="display" style={[styles.value, { top: y(d.value) + (dip ? 8 : -28) }]}>
                    {show(d.value)}
                  </T>
                  <View style={styles.tickLabel}>
                    <T size={12} color="textSecondary" numberOfLines={1}>
                      {d.match.opponent}
                    </T>
                    <T size={12} color="textMuted">
                      {shortDate(d.match.date, locale)}
                    </T>
                  </View>
                </View>
              );
            })}
          </>
        ) : null}
      </View>
    </View>
  );
}

interface Figure {
  key: string;
  label: TranslationKey;
  value: (totals: StatTotals) => number | null;
  show?: 'efficiency' | 'percent';
  flex?: number;
}

const FIGURES: Figure[] = [
  { key: 'points', label: 'report.col.points', value: points, flex: 1.2 },
  { key: 'kills', label: 'report.col.kills', value: (s) => s.kills },
  { key: 'tips', label: 'report.col.tips', value: (s) => s.tips },
  { key: 'blockOuts', label: 'report.col.blockOuts', value: (s) => s.blockOuts },
  { key: 'aces', label: 'report.col.aces', value: (s) => s.aces },
  { key: 'blocks', label: 'report.col.blocks', value: (s) => s.blocks },
  { key: 'digs', label: 'report.col.digs', value: (s) => s.digs },
  { key: 'assists', label: 'report.col.assists', value: (s) => s.assists },
  { key: 'errors', label: 'report.col.errors', value: totalErrors },
  { key: 'hitting', label: 'report.col.hitting', value: hittingPct, show: 'efficiency', flex: 1.25 },
  { key: 'serve', label: 'desktop.col.serve', value: servePct, show: 'percent', flex: 1.25 },
  { key: 'reception', label: 'desktop.col.reception', value: receptionPct, show: 'percent', flex: 1.25 },
  { key: 'positive', label: 'desktop.col.positive', value: positiveReceptionPct, show: 'percent', flex: 1.25 },
  { key: 'score', label: 'desktop.col.score', value: performanceScore, flex: 1.3 },
];

/**
 * Every player against every figure, instead of one ranking at a time. The three
 * best of each column are shaded — for errors, the three with the most.
 */
function PlayerMatrix({
  aggregates,
  selectedId,
  onPick,
}: {
  aggregates: PlayerAggregate[];
  selectedId?: string;
  onPick: (playerId: string) => void;
}) {
  const colors = useColors();
  const { t, locale } = useTranslation();
  const team = useMemo(() => sumStats(aggregates.map((a) => ({ ...a.totals, playerId: a.player.id }))), [aggregates]);

  const best = [
    { bg: colors.primary, fg: colors.onPrimary },
    { bg: colors.shade2, fg: colors.onShade2 },
    { bg: colors.selected, fg: colors.text },
  ];
  const worst = [
    { bg: colors.chartRest, fg: colors.text },
    { bg: colors.border, fg: colors.text },
    { bg: colors.surfaceAlt, fg: colors.text },
  ];
  const show = (figure: Figure, value: number | null) =>
    figure.show === 'efficiency'
      ? formatEfficiency(value)
      : figure.show === 'percent'
        ? formatPercent(value, locale)
        : String(value ?? 0);

  const columns: Column<PlayerAggregate>[] = [
    {
      key: 'player',
      label: t('desktop.player'),
      width: 160,
      render: ({ player }) => <PlayerName number={player.number} name={player.name} />,
      sortValue: ({ player }) => player.name,
      total: t('desktop.team'),
    },
    ...FIGURES.map((figure): Column<PlayerAggregate> => {
      const ranking = aggregates
        .map((a) => figure.value(a.totals))
        .filter((v): v is number => v !== null && v > 0)
        .sort((a, b) => b - a);
      return {
        key: figure.key,
        label: t(figure.label),
        align: 'right',
        flex: figure.flex,
        sortValue: (a) => figure.value(a.totals) ?? Number.NEGATIVE_INFINITY,
        total: show(figure, figure.value(team)),
        render: (a) => {
          const value = figure.value(a.totals);
          const place = value !== null && value > 0 ? ranking.indexOf(value) : -1;
          const tone = place >= 0 && place < 3 ? (figure.key === 'errors' ? worst : best)[place] : undefined;
          if (!tone) return <Cell>{show(figure, value)}</Cell>;
          return (
            <View style={[styles.shade, { backgroundColor: tone.bg }]}>
              <T weight="semibold" tint={tone.fg} numberOfLines={1}>
                {show(figure, value)}
              </T>
            </View>
          );
        },
      };
    }),
  ];

  return (
    <View>
      <View style={styles.titleRow}>
        <Title>{t('desktop.allPlayers')}</Title>
        <View style={styles.keys}>
          <Key color={best.map((b) => b.bg)} label={t('desktop.topThree')} />
          <Key color={worst[0].bg} label={t('desktop.mostErrors')} />
        </View>
      </View>
      <DataTable
        columns={columns}
        rows={aggregates}
        rowHeight={36}
        minWidth={730}
        keyOf={(a) => a.player.id}
        rowLabel={(a) => `${a.player.number} ${a.player.name}, ${t('stat.points')}: ${a.points}`}
        selectedKey={selectedId}
        onRowPress={(a) => onPick(a.player.id)}
        initialSort={{ key: 'points', direction: 'desc' }}
        empty={t('stats.emptyBody')}
      />
    </View>
  );
}

/** The picked player's totals, in the place of the team's points. */
function PlayerTotals({ aggregate }: { aggregate: PlayerAggregate }) {
  const { t, locale } = useTranslation();
  const s = aggregate.totals;
  const facts: [string, string][] = [
    [t('profile.matches'), String(aggregate.matchesPlayed)],
    [t('stat.points'), String(aggregate.points)],
    [t('stat.kills'), String(s.kills)],
    [t('stat.tips'), String(s.tips)],
    [t('stat.blockOuts'), String(s.blockOuts)],
    [t('stat.aces'), String(s.aces)],
    [t('stat.blocks'), String(s.blocks)],
    [t('stat.digs'), String(s.digs)],
    [t('stat.assists'), String(s.assists)],
    [t('stat.hittingPct'), formatEfficiency(hittingPct(s))],
    [t('stat.receptionPct'), formatEfficiency(receptionPct(s))],
    [t('desktop.serveInPlay'), formatPercent(servePct(s), locale)],
    [t('desktop.positiveReception'), formatPercent(positiveReceptionPct(s), locale)],
    [t('stat.errors'), String(totalErrors(s))],
    [t('stat.score'), String(performanceScore(s))],
  ];
  return (
    <View>
      <Title>{`${aggregate.player.number} ${aggregate.player.name}`}</Title>
      <View style={styles.facts}>
        {facts.map(([label, value]) => (
          <View key={label} style={styles.factCell}>
            <Fact label={label} value={value} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** How each side won its points, cause by cause, all on one scale. */
function Sources({ matches }: { matches: Match[] }) {
  const colors = useColors();
  const { t } = useTranslation();
  const ours = pointSources(matches);
  const theirs = lostPoints(matches);
  const max = Math.max(1, ...Object.values(ours), ...Object.values(theirs));
  const sources = (['attack', 'block', 'serve', 'opponentErrors'] as const)
    .map((key) => ({ key, value: ours[key] }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  return (
    <>
      {totalSources(ours) > 0 ? (
        <View>
          <PointsTitle matches={matches} side="us" />
          {sources.map(({ key, value }) => (
            <Meter
              key={key}
              label={t(`desktop.src.${key}`)}
              display={String(value)}
              value={value}
              max={max}
              color={colors.primary}
            />
          ))}
        </View>
      ) : null}
      {sumCauses(theirs) > 0 ? (
        <View>
          <PointsTitle matches={matches} side="them" />
          <LostCauses matches={matches} max={max} />
        </View>
      ) : null}
    </>
  );
}

function Rivals({ matches }: { matches: Match[] }) {
  const { t } = useTranslation();
  const diff = (r: OpponentRecord) => r.pointsFor - r.pointsAgainst;
  const columns: Column<OpponentRecord>[] = [
    {
      key: 'rival',
      label: t('matches.opponent'),
      flex: 3,
      render: (r) => (
        <T weight="semibold" numberOfLines={1}>
          {r.opponent}
        </T>
      ),
      sortValue: (r) => r.opponent,
    },
    {
      key: 'record',
      label: t('desktop.h2h.record'),
      flex: 1.3,
      align: 'right',
      render: (r) => <Cell>{`${r.wins}–${r.losses}${r.draws ? `–${r.draws}` : ''}`}</Cell>,
      sortValue: (r) => r.wins - r.losses,
    },
    {
      key: 'sets',
      label: t('matches.sets'),
      flex: 1.2,
      align: 'right',
      render: (r) => <Cell>{`${r.setsWon}–${r.setsLost}`}</Cell>,
      sortValue: (r) => r.setsWon - r.setsLost,
    },
    {
      key: 'points',
      label: t('desktop.points'),
      flex: 1.4,
      align: 'right',
      render: (r) => <Cell>{signed(diff(r))}</Cell>,
      sortValue: diff,
    },
  ];
  return (
    <View>
      <Title>{t('h2h.title')}</Title>
      <DataTable
        columns={columns}
        rows={headToHead(matches)}
        rowHeight={30}
        keyOf={(r) => r.opponent}
        rowLabel={(r) => `${r.opponent}: ${r.wins}–${r.losses}, ${signed(diff(r))}`}
        initialSort={{ key: 'points', direction: 'desc' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { flex: 1 },
  panes: { flex: 1, flexDirection: 'row' },
  main: { paddingTop: 14, paddingBottom: 24, paddingHorizontal: 24, gap: 16 },
  aside: { flexGrow: 0, width: 348, borderLeftWidth: 1 },
  side: { paddingTop: 14, paddingBottom: 24, paddingHorizontal: 24, gap: 18 },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 6,
    minHeight: 32,
  },
  keys: { flexDirection: 'row', gap: 12 },
  plot: { height: TOP + PLOT + 64, marginTop: 4 },
  tick: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center' },
  value: { position: 'absolute' },
  tickLabel: { position: 'absolute', top: TOP + PLOT + 28, left: 2, right: 2, alignItems: 'center' },
  shade: { alignSelf: 'stretch', alignItems: 'flex-end', marginHorizontal: -5, paddingHorizontal: 5, paddingVertical: 4, borderRadius: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, marginTop: 10 },
  factCell: { width: '33.33%', paddingRight: 8 },
});
