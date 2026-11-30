import { BarChart3 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarList, type BarDatum } from '@/components/charts/bar-list';
import { TrendLine, type TrendPoint } from '@/components/charts/trend-line';
import { FormStrip } from '@/components/form-strip';
import { HeadToHead } from '@/components/head-to-head';
import { Jersey } from '@/components/jersey';
import { LostPointSources } from '@/components/lost-point-sources';
import { PointSources } from '@/components/point-sources';
import { ScreenHeader } from '@/components/screen-header';
import { StatTile } from '@/components/stat-tile';
import { ChoiceChips } from '@/components/ui/fields';
import { EmptyState } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { useDesktop, useDockInset } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatEfficiency } from '@/lib/format';
import {
  METRICS,
  TREND_METRICS,
  aggregateByPlayer,
  hittingPct,
  isPercentMetric,
  lostPoints,
  metricValue,
  pointSources,
  points,
  rankAggregates,
  receptionPct,
  sumStats,
  totalErrors,
  trendValue,
  type Metric,
  type TrendMetric,
} from '@/lib/stats';
import { useActiveCategory, useCategoryMatches, useTeamStore } from '@/store/useTeamStore';

/** Translation key for each rankable metric. */
const METRIC_LABEL: Record<Metric, TranslationKey> = {
  score: 'stat.score',
  points: 'stat.points',
  kills: 'stat.kills',
  tips: 'stat.tips',
  blockOuts: 'stat.blockOuts',
  aces: 'stat.aces',
  blocks: 'stat.blocks',
  digs: 'stat.digs',
  assists: 'stat.assists',
  hittingPct: 'stat.hittingPct',
  receptionPct: 'stat.receptionPct',
  positivePct: 'stat.positivePct',
  errors: 'stat.errors',
};

export default function StatsScreen() {
  const { t, locale } = useTranslation();
  const dockInset = useDockInset();
  const desktop = useDesktop();

  const category = useActiveCategory();
  const matches = useCategoryMatches();
  // Ranked from this category's matches; anyone who played in them counts.
  const players = useTeamStore((s) => s.players);

  const [metric, setMetric] = useState<Metric>('points');
  const [selectedPlayerId, setPlayerId] = useState<string>('all');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('points');

  const aggregates = useMemo(() => aggregateByPlayer(matches, players), [matches, players]);

  // A player picked in another category may not have played in this one.
  const playerId = aggregates.some((a) => a.player.id === selectedPlayerId && a.matchesPlayed > 0)
    ? selectedPlayerId
    : 'all';

  /** Totals for the whole team, or for one player when the filter is set. */
  const totals = useMemo(() => {
    if (playerId === 'all') return sumStats(matches.flatMap((m) => m.stats));
    return sumStats(matches.flatMap((m) => m.stats.filter((s) => s.playerId === playerId)));
  }, [matches, playerId]);

  const sources = useMemo(() => pointSources(matches), [matches]);
  const lost = useMemo(() => lostPoints(matches), [matches]);

  const countedMatches = useMemo(() => {
    if (playerId === 'all') return matches.filter((m) => m.stats.length > 0).length;
    return matches.filter((m) => m.stats.some((s) => s.playerId === playerId)).length;
  }, [matches, playerId]);

  const leaderboard = useMemo<BarDatum[]>(
    () =>
      rankAggregates(aggregates, metric).map((entry) => {
        const value = metricValue(entry.totals, metric);
        return {
          id: entry.player.id,
          label: entry.player.name,
          display: isPercentMetric(metric) ? formatEfficiency(value) : String(value ?? 0),
          // Percentages can go negative; bar length uses the magnitude.
          value: value ?? 0,
          leading: <Jersey number={entry.player.number} size={28} />,
        };
      }),
    [aggregates, metric],
  );

  const trend = useMemo<TrendPoint[]>(() => {
    const relevant =
      playerId === 'all' ? matches : matches.filter((m) => m.stats.some((s) => s.playerId === playerId));

    // Oldest first so the season reads left to right; dates, not opponent names,
    // label the axis, since two opponents can share their first letters.
    return [...relevant]
      .filter((m) => m.stats.length > 0)
      .sort((x, y) => x.date.localeCompare(y.date) || x.createdAt.localeCompare(y.createdAt))
      .flatMap((m) => {
        const lines = playerId === 'all' ? m.stats : m.stats.filter((s) => s.playerId === playerId);
        const value = trendValue(lines, trendMetric);
        if (value === null) return [];
        return [
          {
            label: new Date(`${m.date}T00:00:00`).toLocaleDateString(locale, {
              day: 'numeric',
              month: 'short',
            }),
            value,
            description: m.opponent,
          },
        ];
      });
  }, [matches, playerId, trendMetric, locale]);

  const hasData = matches.some((m) => m.stats.length > 0 || (m.opponentErrors ?? 0) > 0);

  if (!hasData) {
    return (
      <Screen edges={{ top: true, bottom: false }} bottomInset={dockInset} wide={desktop}>
        <ScreenHeader title={t('stats.title')} subtitle={category?.name} />
        <EmptyState icon={BarChart3} title={t('stats.empty')} body={t('stats.emptyBody')} />
      </Screen>
    );
  }

  const header = (
    <ScreenHeader
      title={t('stats.title')}
      subtitle={[category?.name, t('stats.matchesCounted', { count: countedMatches })]
        .filter(Boolean)
        .join(' · ')}
    />
  );

  const playerFilter = (
    <>
      <SectionHeader title={t('stats.filterPlayer')} />
      {/* Chips wrap onto new lines rather than scrolling sideways. */}
      <ChoiceChips
        accessibilityLabel={t('stats.filterPlayer')}
        value={playerId}
        onChange={setPlayerId}
        options={[
          { value: 'all', label: t('common.all') },
          ...aggregates
            .filter((a) => a.matchesPlayed > 0)
            .map((a) => ({ value: a.player.id, label: `#${a.player.number} ${a.player.name}` })),
        ]}
      />
    </>
  );

  // Six to a row on a computer; on a phone, as many as fit.
  const tile = desktop ? styles.desktopTile : undefined;
  const totalsSection = (
    <View style={styles.section}>
      <SectionHeader title={t('stats.teamTotals')} />
      <View style={styles.tiles}>
        <StatTile style={tile} label={t('stat.points')} value={String(points(totals))} />
        <StatTile style={tile} label={t('stat.kills')} value={String(totals.kills)} />
        <StatTile style={tile} label={t('stat.tips')} value={String(totals.tips)} />
        <StatTile style={tile} label={t('stat.blockOuts')} value={String(totals.blockOuts)} />
        <StatTile style={tile} label={t('stat.aces')} value={String(totals.aces)} />
        <StatTile style={tile} label={t('stat.blocks')} value={String(totals.blocks)} />
        <StatTile style={tile} label={t('stat.digs')} value={String(totals.digs)} />
        <StatTile style={tile} label={t('stat.assists')} value={String(totals.assists)} />
        <StatTile style={tile} label={t('stat.hittingPct')} value={formatEfficiency(hittingPct(totals))} />
        <StatTile style={tile} label={t('stat.receptionPct')} value={formatEfficiency(receptionPct(totals))} />
        <StatTile
          style={tile}
          label={t('stat.errors')}
          value={String(totalErrors(totals))}
          valueColor="loss"
        />
      </View>
    </View>
  );

  // Opponent errors belong to the team, so the breakdown is the team's only.
  const teamSections =
    playerId === 'all' ? (
      <>
        <PointSources sources={sources} style={styles.section} />
        <LostPointSources lost={lost} style={styles.section} />

        <View style={styles.section}>
          <SectionHeader title={t('form.title')} />
          <FormStrip matches={matches} />
        </View>
        <HeadToHead matches={matches} style={styles.section} />
      </>
    ) : null;

  const trendSection = (
    <View style={styles.section}>
      <SectionHeader title={t('stats.trend')} hint={t('stats.trendHint')} />
      <ChoiceChips<TrendMetric>
        accessibilityLabel={t('stats.trend')}
        value={trendMetric}
        onChange={setTrendMetric}
        options={TREND_METRICS.map((m) => ({ value: m, label: t(`stat.${m}`) }))}
      />
      <Card tone="flat" style={styles.leaderboard}>
        <TrendLine
          data={trend}
          emptyLabel={t('stats.noChartData')}
          summaryLabel={`${t(`stat.${trendMetric}`)}. ${trend
            .map((p) => `${p.label} ${p.description ?? ''}: ${p.value}`)
            .join(', ')}`}
        />
      </Card>
    </View>
  );

  const leaderboardSection = (
    <View style={styles.section}>
      <SectionHeader title={t('stats.leaderboard')} hint={t('stats.sortBy')} />
      <ChoiceChips
        accessibilityLabel={t('stats.sortBy')}
        value={metric}
        onChange={setMetric}
        options={METRICS.map((m) => ({ value: m, label: t(METRIC_LABEL[m]) }))}
      />
      <Card tone="flat" style={styles.leaderboard}>
        <BarList data={leaderboard} emptyLabel={t('stats.emptyBody')} />
      </Card>
    </View>
  );

  if (desktop) {
    // The numbers across the top, then the season's shape on the left and where
    // the points came from on the right.
    return (
      <Screen edges={{ top: true, bottom: false }} wide>
        {header}
        {playerFilter}
        {totalsSection}
        <View style={styles.dashboard}>
          <View style={styles.main}>
            {trendSection}
            {leaderboardSection}
          </View>
          {teamSections ? <View style={styles.side}>{teamSections}</View> : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={{ top: true, bottom: false }} bottomInset={dockInset}>
      {header}
      {playerFilter}
      {totalsSection}
      {teamSections}
      {trendSection}
      {leaderboardSection}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: Spacing.xl },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  leaderboard: { marginTop: Spacing.sm },
  desktopTile: { flexGrow: 0, flexBasis: '15.8%' },
  dashboard: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xl },
  main: { flex: 3, minWidth: 0 },
  side: { flex: 2, minWidth: 0 },
});
