import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, BarChart3, ChevronRight, Pencil, Plus, UserX } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TrendLine, type TrendPoint } from '@/components/charts/trend-line';
import { Jersey } from '@/components/jersey';
import { Columns } from '@/components/ui/columns';
import { StatTile } from '@/components/stat-tile';
import { Button, IconButton } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { ChoiceChips } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, Divider, SectionHeader } from '@/components/ui/surfaces';
import { SwipeToDelete, useSingleOpenRow } from '@/components/ui/swipe-to-delete';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { useDesktop } from '@/constants/layout';
import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatEfficiency, formatPercent } from '@/lib/format';
import {
  METRIC_GROUPS,
  PHYSICAL_METRICS,
  assessmentsFor,
  changeTone,
  formatMeasurement,
  metricSeries,
  summarizeMetric,
} from '@/lib/physical';
import { positionLabels } from '@/lib/positions';
import {
  gameLog,
  hittingPct,
  matchResult,
  points,
  positiveReceptionPct,
  receptionPct,
  seasonOf,
  servePct,
  setsLost,
  setsWon,
  totalErrors,
} from '@/lib/stats';
import { useTeamStore } from '@/store/useTeamStore';
import type { Assessment, PhysicalMetric, PlayerMatchStat } from '@/types';

/** What the match-by-match chart can follow. Percentages are charted as 0-100. */
const TREND_METRICS = ['points', 'hittingPct', 'positivePct', 'servePct'] as const;
type TrendMetric = (typeof TREND_METRICS)[number];

const trendValue = (stat: PlayerMatchStat, metric: TrendMetric): number | null => {
  if (metric === 'points') return points(stat);
  const share =
    metric === 'hittingPct'
      ? hittingPct(stat)
      : metric === 'positivePct'
        ? positiveReceptionPct(stat)
        : servePct(stat);
  return share === null ? null : Math.round(share * 100);
};

export default function PlayerProfileScreen() {
  const router = useRouter();
  const desktop = useDesktop();
  const colors = useColors();
  const toast = useToast();
  const { t, formatDate, locale } = useTranslation();

  const { id } = useLocalSearchParams<{ id: string }>();
  const player = useTeamStore((s) => s.players.find((p) => p.id === id));
  const categories = useTeamStore((s) => s.categories);
  const allMatches = useTeamStore((s) => s.matches);
  const allAssessments = useTeamStore((s) => s.assessments);
  const removeAssessment = useTeamStore((s) => s.removeAssessment);
  const restoreAssessment = useTeamStore((s) => s.restoreAssessment);

  const { onSwipeOpen, forget: forgetOpenRow } = useSingleOpenRow();

  /** Oldest first. */
  const assessments = useMemo(() => assessmentsFor(allAssessments, id), [allAssessments, id]);

  /** Oldest first; a player's matches across every category they are on. */
  const log = useMemo(() => gameLog(allMatches, id), [allMatches, id]);
  const season = useMemo(() => seasonOf(log), [log]);
  const [trendPick, setTrendPick] = useState<TrendMetric>('points');
  const trendSeries: TrendPoint[] = log.flatMap(({ match, stat }) => {
    const value = trendValue(stat, trendPick);
    return value === null
      ? []
      : [
          {
            label: new Date(`${match.date}T00:00:00`).toLocaleDateString(locale, {
              day: 'numeric',
              month: 'short',
            }),
            value,
            description: match.opponent,
          },
        ];
  });

  // The chart only offers metrics that have actually been measured.
  const measured = PHYSICAL_METRICS.filter((m) =>
    assessments.some((a) => a.values[m.key] !== undefined),
  );
  const [chartPick, setChartPick] = useState<PhysicalMetric>('height');
  const chartMetric = measured.some((m) => m.key === chartPick) ? chartPick : measured[0]?.key;

  const trend: TrendPoint[] = chartMetric
    ? metricSeries(assessments, chartMetric).map((p) => ({
        label: new Date(`${p.date}T00:00:00`).toLocaleDateString(locale, {
          day: 'numeric',
          month: 'short',
        }),
        value: p.value,
      }))
    : [];

  if (!player) {
    return (
      <Screen edges={{ top: false, bottom: true }}>
        <EmptyState icon={UserX} title={t('profile.notFound')} body={t('profile.notFoundBody')} />
      </Screen>
    );
  }

  const firstName = player.name.split(' ')[0];
  const measure = (assessmentId?: string) =>
    router.push({
      pathname: '/player/measure',
      params: assessmentId ? { playerId: player.id, id: assessmentId } : { playerId: player.id },
    });

  const value = (v: number, unit: string) => `${formatMeasurement(v, locale)} ${unit}`;
  const signed = (v: number, unit: string) =>
    `${v > 0 ? '+' : v < 0 ? '−' : '±'}${value(Math.abs(v), unit)}`;

  /** "Height 180 cm · Weight 71 kg" — what one test recorded. */
  const summary = (a: Assessment) =>
    PHYSICAL_METRICS.filter((m) => a.values[m.key] !== undefined)
      .map((m) => `${t(`physical.metric.${m.key}`)} ${value(a.values[m.key]!, m.unit)}`)
      .join(' · ');

  const deleteAssessment = (assessment: Assessment) => {
    forgetOpenRow();
    removeAssessment(assessment.id);
    toast({
      message: t('physical.deleted'),
      actionLabel: t('common.undo'),
      onAction: () => restoreAssessment(assessment),
    });
  };

  // Three to a row on a computer, so no label is cut short.
  const tile = desktop ? styles.desktopTile : undefined;

  const profile = (
    <>
      {/* Identity first: the number is how teammates and scorers know them. */}
      <Card style={styles.hero}>
        <Jersey number={player.number} size={76} tone="primary" />
        <View style={styles.flex}>
          <Text variant="title" numberOfLines={2} accessibilityRole="header">
            {player.name}
          </Text>
          <Text variant="body" color="textSecondary" numberOfLines={2}>
            {positionLabels(t, player.positions)}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {categories
              .filter((c) => player.categoryIds.includes(c.id))
              .map((c) => c.name)
              .join(' · ')}
          </Text>
          {!player.active ? (
            <View style={styles.badges}>
              <Badge label={t('team.inactive')} tone="neutral" />
            </View>
          ) : null}
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader
          title={t('profile.season')}
          hint={log.length > 0 ? t('profile.seasonHint', { count: log.length }) : undefined}
        />
        {log.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title={t('profile.noMatches')}
            body={t('profile.noMatchesBody', { name: firstName })}
          />
        ) : (
          <View style={styles.tiles}>
            <StatTile style={tile} label={t('profile.matches')} value={String(season.matchesPlayed)} />
            <StatTile style={tile} label={t('stat.points')} value={String(points(season.totals))} />
            <StatTile style={tile} label={t('stat.kills')} value={String(season.totals.kills)} />
            <StatTile style={tile} label={t('stat.aces')} value={String(season.totals.aces)} />
            <StatTile style={tile} label={t('stat.blocks')} value={String(season.totals.blocks)} />
            <StatTile style={tile} label={t('stat.digs')} value={String(season.totals.digs)} />
            <StatTile
              style={tile}
              label={t('stat.hittingPct')}
              value={formatEfficiency(hittingPct(season.totals))}
            />
            <StatTile
              style={tile}
              label={t('stat.receptionPct')}
              value={formatEfficiency(receptionPct(season.totals))}
            />
            <StatTile
              style={tile}
              label={t('stat.servePct')}
              value={formatPercent(servePct(season.totals), locale)}
            />
            <StatTile
              style={tile}
              label={t('stat.errors')}
              value={String(totalErrors(season.totals))}
              valueColor="loss"
            />
          </View>
        )}
      </View>

      {log.length > 0 ? (
        <>
          <View style={styles.section}>
            <SectionHeader title={t('profile.trend')} />
            <ChoiceChips<TrendMetric>
              accessibilityLabel={t('profile.trend')}
              value={trendPick}
              onChange={setTrendPick}
              options={TREND_METRICS.map((metric) => ({
                value: metric,
                label: t(`stat.${metric}`),
              }))}
            />
            <Card tone="flat" style={styles.chart}>
              <TrendLine
                data={trendSeries}
                emptyLabel={t('profile.trendNeedsTwo')}
                summaryLabel={`${t(`stat.${trendPick}`)}. ${trendSeries
                  .map((p) => `${p.label} ${p.description}: ${p.value}`)
                  .join(', ')}`}
              />
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeader title={t('profile.gameLog')} />
            <View style={styles.history}>
              {/* Newest first: the match just played is the one being looked for. */}
              {[...log].reverse().map(({ match, stat }) => {
                const result = matchResult(match);
                const resultText = `${t(`matches.${result}`)} ${setsWon(match)}-${setsLost(match)}`;
                const line = t('profile.log', {
                  points: points(stat),
                  kills: stat.kills,
                  aces: stat.aces,
                  blocks: stat.blocks,
                });
                const rates = t('profile.logRates', {
                  hitting: formatEfficiency(hittingPct(stat)),
                  serve: formatPercent(servePct(stat), locale),
                });
                return (
                  <Pressable
                    key={match.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDate(match.date, 'long')}, ${t('common.vs')} ${match.opponent}, ${resultText}. ${line}`}
                    onPress={() => router.push(`/match/${match.id}`)}
                    style={({ pressed }) => pressed && styles.pressed}>
                    <Card style={styles.logRow}>
                      <View style={styles.flex}>
                        <Text variant="caption" color="textMuted">
                          {formatDate(match.date)}
                        </Text>
                        <Text variant="subheading" numberOfLines={1}>
                          {t('common.vs')} {match.opponent}
                        </Text>
                        <Text variant="label" color="textSecondary" style={styles.tabular}>
                          {line}
                        </Text>
                        <Text variant="caption" color="textMuted" style={styles.tabular}>
                          {rates}
                        </Text>
                      </View>
                      <View style={styles.logEnd}>
                        <Badge label={resultText} tone={result} />
                        <ChevronRight size={IconSize.md} color={colors.textMuted} />
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </>
      ) : null}
    </>
  );

  const physical = (
    <>
      <View style={styles.section}>
        <SectionHeader title={t('physical.title')} />
        <Button label={t('physical.new')} icon={Plus} fullWidth onPress={() => measure()} />
      </View>

      {assessments.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={t('physical.empty')}
          body={t('physical.emptyBody', { name: firstName })}
        />
      ) : (
        <>
          {/* Latest value of each metric, and how it moved since the test before. */}
          {METRIC_GROUPS.map((group) => (
            <View key={group} style={styles.section}>
              <SectionHeader title={t(`physical.group.${group}`)} />
              <Card tone="flat" padded={false}>
                {PHYSICAL_METRICS.filter((m) => m.group === group).map((metric, index) => {
                  const stat = summarizeMetric(assessments, metric.key);
                  const tone = changeTone(metric, stat?.change ?? null);
                  const label = t(`physical.metric.${metric.key}`);
                  const changeText =
                    stat && stat.change !== null
                      ? t('physical.sinceLast', { change: signed(stat.change, metric.unit) })
                      : null;
                  return (
                    <View key={metric.key}>
                      {index > 0 ? <Divider /> : null}
                      <View
                        accessible
                        accessibilityRole="text"
                        accessibilityLabel={
                          stat
                            ? [
                                `${label}: ${value(stat.latest.value, metric.unit)}`,
                                formatDate(stat.latest.date, 'long'),
                                changeText ?? t('physical.firstTest'),
                              ].join('. ')
                            : `${label}: ${t('physical.notMeasured')}`
                        }
                        style={styles.metricRow}>
                        <View style={styles.flex}>
                          <Text variant="subheading">{label}</Text>
                          <Text variant="caption" color="textMuted" numberOfLines={1}>
                            {stat ? formatDate(stat.latest.date) : ' '}
                          </Text>
                        </View>
                        <View style={styles.metricRight}>
                          <Text variant="heading" style={styles.tabular}>
                            {stat ? value(stat.latest.value, metric.unit) : '—'}
                          </Text>
                          {changeText ? (
                            <Badge label={changeText} tone={tone} />
                          ) : (
                            <Text variant="caption" color="textMuted">
                              {stat ? t('physical.firstTest') : t('physical.notMeasured')}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </Card>
            </View>
          ))}

          {chartMetric ? (
            <View style={styles.section}>
              <SectionHeader title={t('physical.progress')} />
              <ChoiceChips
                accessibilityLabel={t('physical.progress')}
                value={chartMetric}
                onChange={setChartPick}
                options={measured.map((m) => ({
                  value: m.key,
                  label: t(`physical.metric.${m.key}`),
                }))}
              />
              <Card tone="flat" style={styles.chart}>
                <TrendLine
                  data={trend}
                  emptyLabel={t('physical.needsTwo')}
                  summaryLabel={`${t(`physical.metric.${chartMetric}`)}. ${trend
                    .map((p) => `${p.label}: ${p.value}`)
                    .join(', ')}`}
                />
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title={t('physical.history')} />
            <View style={styles.history}>
              {/* Newest first: the latest test is the one most often corrected. */}
              {[...assessments].reverse().map((assessment) => (
                <SwipeToDelete
                  key={assessment.id}
                  accessibilityLabel={`${formatDate(assessment.date, 'long')}: ${summary(assessment)}`}
                  onPress={() => measure(assessment.id)}
                  onDelete={() => deleteAssessment(assessment)}
                  onSwipeOpen={onSwipeOpen}>
                  <Card style={styles.historyRow}>
                    <Text variant="subheading">{formatDate(assessment.date, 'long')}</Text>
                    <Text variant="label" color="textSecondary" style={styles.tabular}>
                      {summary(assessment)}
                    </Text>
                    {assessment.notes ? (
                      <Text variant="caption" color="textMuted" numberOfLines={2}>
                        {assessment.notes}
                      </Text>
                    ) : null}
                  </Card>
                </SwipeToDelete>
              ))}
            </View>
          </View>
        </>
      )}
    </>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon={Pencil}
              tone="primary"
              accessibilityLabel={t('team.edit')}
              onPress={() => router.push({ pathname: '/player/edit', params: { id: player.id } })}
            />
          ),
        }}
      />
      <Screen edges={{ top: false, bottom: true }} wide={desktop}>
        {/* On a computer: matches on the left, physical tests beside them. */}
        {desktop ? (
          <Columns start={profile} end={physical} />
        ) : (
          <>
            {profile}
            {physical}
          </>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, marginTop: Spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.sm },
  section: { marginTop: Spacing.xl },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  metricRight: { alignItems: 'flex-end', gap: Spacing.xs },
  chart: { marginTop: Spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  desktopTile: { flexGrow: 0, flexBasis: '31.8%' },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  logEnd: { alignItems: 'flex-end', gap: Spacing.xs },
  pressed: { opacity: 0.7 },
  history: { gap: Spacing.sm },
  historyRow: { gap: 2, padding: Spacing.md },
  tabular: { fontVariant: ['tabular-nums'] },
});
