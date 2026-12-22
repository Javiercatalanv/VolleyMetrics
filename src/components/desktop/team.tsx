import { useRouter } from 'expo-router';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatEfficiency, formatPercent, shortDate } from '@/lib/format';
import { PHYSICAL_METRICS, assessmentsFor, formatMeasurement, summarizeMetric } from '@/lib/physical';
import { positionLabels } from '@/lib/positions';
import { findIn } from '@/lib/search';
import {
  aggregateByPlayer,
  gameLog,
  hittingPct,
  matchResult,
  points,
  positiveReceptionPct,
  seasonOf,
  servePct,
  totalErrors,
  type PlayerAggregate,
} from '@/lib/stats';
import { snapshotPlayer, useCategoryMatches, useCategoryPlayers, useTeamStore } from '@/store/useTeamStore';
import { POSITIONS, type Assessment, type Player, type PlayerMatchStat, type Position } from '@/types';

import { Cell, DataTable, type Column } from './data-table';
import { DButton, EmptyPane, Fact, Input, PageBar, PlayerName, Segmented, Select, T, Title, useOpen, useSideBySide } from './ui';

type Status = 'all' | 'active' | 'inactive';

/** The roster as a table, and the picked player's season beside it. */
export function DesktopTeam({ playerId }: { playerId?: string }) {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const sideBySide = useSideBySide();
  const { t } = useTranslation();
  const go = useOpen();

  const everyone = useTeamStore((s) => s.players);
  const players = useCategoryPlayers();
  const matches = useCategoryMatches();
  const removePlayer = useTeamStore((s) => s.removePlayer);
  const restorePlayer = useTeamStore((s) => s.restorePlayer);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [position, setPosition] = useState<Position | 'all'>('all');

  const aggregates = useMemo(
    () => new Map(aggregateByPlayer(matches, players).map((a) => [a.player.id, a])),
    [matches, players],
  );
  const actives = players.filter((p) => p.active).length;
  const shown = players.filter(
    (p) =>
      (status === 'all' || p.active === (status === 'active')) &&
      (position === 'all' || p.positions.includes(position)) &&
      (!query.trim() || findIn(p.name, query) || String(p.number).startsWith(query.trim().replace(/^#/, ''))),
  );

  // Someone opened from a match may have left this squad since: their season still shows.
  const picked =
    everyone.find((p) => p.id === playerId) ??
    [...shown].sort((a, b) => (aggregates.get(b.id)?.points ?? 0) - (aggregates.get(a.id)?.points ?? 0))[0];

  const remove = (player: Player) => {
    const snapshot = snapshotPlayer(player.id);
    removePlayer(player.id);
    toast({
      message: t('team.deleted'),
      actionLabel: t('common.undo'),
      onAction: () => restorePlayer(player, snapshot),
    });
  };
  const add = (
    <DButton label={t('team.new')} icon={Plus} variant="primary" onPress={() => router.push('/player/edit')} />
  );

  if (players.length === 0 && !picked) {
    return (
      <View style={[styles.page, { backgroundColor: colors.background }]}>
        <PageBar title={t('team.title')} />
        <EmptyPane title={t('team.empty')} body={t('team.emptyBody')} action={add} />
      </View>
    );
  }

  const roster = (
    <View style={[styles.roster, sideBySide && styles.flex]}>
      <View style={styles.filters}>
        <View style={styles.search}>
          <Input
            label={t('team.searchPlaceholder')}
            placeholder={t('team.searchPlaceholder')}
            value={query}
            onChange={setQuery}
          />
        </View>
        <Segmented<Status>
          label={t('desktop.status')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: `${t('common.all')} ${players.length}` },
            { value: 'active', label: `${t('desktop.actives')} ${actives}` },
            { value: 'inactive', label: `${t('desktop.inactives')} ${players.length - actives}` },
          ]}
        />
        <Select<Position | 'all'>
          label={t('desktop.position')}
          width={164}
          value={position}
          onChange={setPosition}
          options={[
            { value: 'all', label: `${t('desktop.position')}: ${t('desktop.allPositions').toLocaleLowerCase()}` },
            ...POSITIONS.map((p) => ({ value: p, label: t(`position.${p}`) })),
          ]}
        />
      </View>
      <RosterTable
        players={shown}
        aggregates={aggregates}
        selectedId={picked?.id}
        onPick={(p) => go.player(p.id)}
        onEdit={(p) => router.push({ pathname: '/player/edit', params: { id: p.id } })}
        onDelete={remove}
      />
    </View>
  );

  const profile = picked ? (
    <Profile key={picked.id} player={picked} />
  ) : (
    <EmptyPane title={t('desktop.pickPlayer')} />
  );

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <PageBar title={t('team.title')} actions={add} />
      {sideBySide ? (
        <View style={styles.panes}>
          <ScrollView style={styles.flex}>{roster}</ScrollView>
          <ScrollView style={[styles.profile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {profile}
          </ScrollView>
        </View>
      ) : (
        <ScrollView>
          {roster}
          <View style={{ backgroundColor: colors.surface }}>{profile}</View>
        </ScrollView>
      )}
    </View>
  );
}

function RosterTable({
  players,
  aggregates,
  selectedId,
  onPick,
  onEdit,
  onDelete,
}: {
  players: Player[];
  aggregates: Map<string, PlayerAggregate>;
  selectedId?: string;
  onPick: (player: Player) => void;
  onEdit: (player: Player) => void;
  onDelete: (player: Player) => void;
}) {
  const { t, locale } = useTranslation();
  const played = (p: Player) => aggregates.get(p.id)?.matchesPlayed ?? 0;
  const figure = (
    key: string,
    label: TranslationKey,
    value: (a: PlayerAggregate) => number | null,
    show: (value: number | null) => string = (v) => String(v ?? 0),
    extra: Partial<Column<Player>> = {},
  ): Column<Player> => {
    const of = (p: Player) => {
      const a = aggregates.get(p.id);
      return a && a.matchesPlayed > 0 ? value(a) : null;
    };
    return {
      key,
      label: t(label),
      align: 'right',
      render: (p) => <Cell>{played(p) === 0 ? '—' : show(of(p))}</Cell>,
      sortValue: (p) => of(p) ?? Number.NEGATIVE_INFINITY,
      ...extra,
    };
  };
  const columns: Column<Player>[] = [
    {
      key: 'player',
      label: t('desktop.player'),
      flex: 4.3,
      render: (p) => <PlayerName number={p.number} name={p.name} />,
      sortValue: (p) => p.number,
    },
    {
      key: 'position',
      label: t('desktop.position'),
      flex: 2.9,
      render: (p) => (
        <Cell secondary>{p.active ? positionLabels(t, p.positions) : t('team.inactive')}</Cell>
      ),
      sortValue: (p) => positionLabels(t, p.positions),
    },
    figure('played', 'desktop.col.played', (a) => a.matchesPlayed),
    figure('points', 'stat.points', (a) => a.points, undefined, {
      flex: 1.4,
      render: (p) => <Cell strong>{played(p) === 0 ? '—' : (aggregates.get(p.id)?.points ?? 0)}</Cell>,
    }),
    figure('kills', 'report.col.kills', (a) => a.totals.kills),
    figure('aces', 'report.col.aces', (a) => a.totals.aces),
    figure('blocks', 'report.col.blocks', (a) => a.totals.blocks),
    figure('digs', 'report.col.digs', (a) => a.totals.digs),
    figure('errors', 'report.col.errors', (a) => totalErrors(a.totals)),
    figure('hitting', 'report.col.hitting', (a) => hittingPct(a.totals), formatEfficiency, { flex: 1.3 }),
    figure('positive', 'desktop.col.positive', (a) => positiveReceptionPct(a.totals), (v) => formatPercent(v, locale), {
      flex: 1.3,
    }),
  ];
  return (
    <DataTable
      columns={columns}
      rows={players}
      rowHeight={42}
      minWidth={680}
      keyOf={(p) => p.id}
      rowLabel={(p) =>
        `${p.number} ${p.name}, ${positionLabels(t, p.positions)}${p.active ? '' : `, ${t('team.inactive')}`}`
      }
      selectedKey={selectedId}
      onRowPress={onPick}
      muted={(p) => !p.active}
      actions={[
        { icon: Pencil, label: t('common.edit'), onPress: onEdit },
        { icon: Trash2, label: t('common.delete'), danger: true, onPress: onDelete },
      ]}
      empty={t('team.noResults')}
    />
  );
}

const METRICS = ['points', 'hittingPct', 'positivePct', 'servePct'] as const;
type ProfileMetric = (typeof METRICS)[number];

const metricOf = (stat: PlayerMatchStat, metric: ProfileMetric): number | null => {
  if (metric === 'points') return points(stat);
  const share =
    metric === 'hittingPct' ? hittingPct(stat) : metric === 'positivePct' ? positiveReceptionPct(stat) : servePct(stat);
  return share === null ? null : Math.round(share * 100);
};

/** The most matches the chart draws; the table below has them all. */
const CHART_MATCHES = 8;

/** One player's season, match by match, and their physical tests. */
function Profile({ player }: { player: Player }) {
  const router = useRouter();
  const colors = useColors();
  const { t, locale } = useTranslation();
  const go = useOpen();
  const categories = useTeamStore((s) => s.categories);
  const allMatches = useTeamStore((s) => s.matches);

  /** Oldest first; a player's matches across every squad they are on. */
  const log = useMemo(() => gameLog(allMatches, player.id), [allMatches, player.id]);
  const { totals, matchesPlayed } = useMemo(() => seasonOf(log), [log]);
  const [metric, setMetric] = useState<ProfileMetric>('points');

  type Entry = (typeof log)[number];
  const figure = (
    key: string,
    label: TranslationKey,
    value: (s: PlayerMatchStat) => number | null,
    show: (value: number | null) => string = (v) => String(v ?? 0),
    flex = 1,
  ): Column<Entry> => ({
    key,
    label: t(label),
    align: 'right',
    flex,
    render: ({ stat }) => <Cell>{show(value(stat))}</Cell>,
    sortValue: ({ stat }) => value(stat) ?? Number.NEGATIVE_INFINITY,
  });

  return (
    <View>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <T size={88} weight="display" tint={colors.onPrimary} style={styles.heroNumber}>
          {player.number}
        </T>
        <View style={styles.flex}>
          <T size={28} weight="display" tint={colors.onPrimary} accessibilityRole="header" numberOfLines={2}>
            {player.name}
          </T>
          <T size={14} tint={colors.onPrimary} numberOfLines={2}>
            {[
              positionLabels(t, player.positions),
              ...categories.filter((c) => player.categoryIds.includes(c.id)).map((c) => c.name),
              ...(player.active ? [] : [t('team.inactive')]),
            ].join(' · ')}
          </T>
        </View>
        <DButton
          label={`${t('common.edit')}: ${player.name}`}
          icon={Pencil}
          iconOnly
          onPress={() => router.push({ pathname: '/player/edit', params: { id: player.id } })}
        />
      </View>

      <View style={styles.body}>
        {log.length === 0 ? (
          <T color="textMuted">{t('profile.noMatchesBody', { name: player.name.split(' ')[0] })}</T>
        ) : (
          <>
            <View style={styles.facts}>
              {(
                [
                  [t('stat.points'), String(points(totals))],
                  [t('stat.hittingPct'), formatEfficiency(hittingPct(totals))],
                  [t('desktop.serveInPlay'), formatPercent(servePct(totals), locale)],
                  [t('desktop.positiveReception'), formatPercent(positiveReceptionPct(totals), locale)],
                  [t('stat.blocks'), String(totals.blocks)],
                  [t('stat.digs'), String(totals.digs)],
                  [t('stat.assists'), String(totals.assists)],
                  [t('stat.errors'), String(totalErrors(totals))],
                ] as const
              ).map(([label, value]) => (
                <View key={label} style={styles.factCell}>
                  <Fact label={label} value={value} />
                </View>
              ))}
            </View>

            <View>
              <View style={styles.titleRow}>
                <Title>{t('profile.trend')}</Title>
                <Select<ProfileMetric>
                  label={t('profile.trend')}
                  width={160}
                  height={28}
                  value={metric}
                  onChange={setMetric}
                  options={METRICS.map((m) => ({ value: m, label: t(`stat.${m}`) }))}
                />
              </View>
              <Bars
                bars={log
                  .flatMap(({ match, stat }) => {
                    const value = metricOf(stat, metric);
                    return value === null ? [] : [{ key: match.id, value, label: shortDate(match.date, locale), rival: match.opponent }];
                  })
                  .slice(-CHART_MATCHES)}
              />
            </View>

            <View>
              <Title>{`${t('profile.gameLog')} · ${matchesPlayed}`}</Title>
              <DataTable
                columns={[
                  {
                    key: 'rival',
                    label: t('matches.opponent'),
                    flex: 3.4,
                    render: ({ match }) => (
                      <T weight="semibold" numberOfLines={1}>
                        {match.opponent}
                      </T>
                    ),
                    sortValue: ({ match }) => match.date,
                  },
                  figure('points', 'report.col.points', points),
                  figure('hitting', 'report.col.hitting', hittingPct, formatEfficiency, 1.4),
                  figure('aces', 'report.col.aces', (s) => s.aces),
                  figure('blocks', 'report.col.blocks', (s) => s.blocks),
                  figure('errors', 'report.col.errors', totalErrors),
                ]}
                rows={[...log].reverse()}
                rowHeight={30}
                keyOf={({ match }) => match.id}
                rowLabel={({ match, stat }) =>
                  `${shortDate(match.date, locale)}, ${t('common.vs')} ${match.opponent}, ${t(`matches.${matchResult(match)}`)}. ${t('stat.points')}: ${points(stat)}`
                }
                onRowPress={({ match }) => go.match(match.id)}
              />
            </View>
          </>
        )}
        <Physical player={player} />
      </View>
    </View>
  );
}

const BARS = 64;

function Bars({ bars }: { bars: { key: string; value: number; label: string; rival: string }[] }) {
  const colors = useColors();
  const { t } = useTranslation();
  if (bars.length === 0) return <T color="textMuted">{t('profile.trendNeedsTwo')}</T>;
  const max = Math.max(1, ...bars.map((b) => Math.abs(b.value)));
  return (
    <View style={styles.bars}>
      {bars.map((bar, index) => (
        <View
          key={bar.key}
          accessible
          accessibilityLabel={`${bar.label}, ${bar.rival}: ${bar.value}`}
          style={styles.barCell}>
          <T size={12} weight="semibold" color={bar.value < 0 ? 'loss' : 'text'}>
            {bar.value}
          </T>
          <View
            style={[
              styles.bar,
              {
                height: Math.max(2, (BARS * Math.max(0, bar.value)) / max),
                backgroundColor: index === bars.length - 1 ? colors.primary : colors.chart2,
              },
            ]}
          />
          <T size={11} color="textMuted" numberOfLines={1}>
            {bar.label}
          </T>
        </View>
      ))}
    </View>
  );
}

/** Height and weight now, how they moved, and every test behind them. */
function Physical({ player }: { player: Player }) {
  const router = useRouter();
  const toast = useToast();
  const { t, locale } = useTranslation();
  const all = useTeamStore((s) => s.assessments);
  const removeAssessment = useTeamStore((s) => s.removeAssessment);
  const restoreAssessment = useTeamStore((s) => s.restoreAssessment);
  const tests = useMemo(() => assessmentsFor(all, player.id), [all, player.id]);

  const show = (value: number, unit: string) => `${formatMeasurement(value, locale)} ${unit}`;
  const change = (value: number, unit: string) =>
    `${value > 0 ? '+' : value < 0 ? '−' : '±'}${show(Math.abs(value), unit)}`;
  const measure = (id?: string) =>
    router.push({ pathname: '/player/measure', params: id ? { playerId: player.id, id } : { playerId: player.id } });
  const remove = (test: Assessment) => {
    removeAssessment(test.id);
    toast({ message: t('physical.deleted'), actionLabel: t('common.undo'), onAction: () => restoreAssessment(test) });
  };

  return (
    <View style={styles.physical}>
      <View style={styles.titleRow}>
        <Title>{t('physical.title')}</Title>
        <DButton label={t('physical.new')} icon={Plus} small onPress={() => measure()} />
      </View>
      {tests.length === 0 ? (
        <T color="textMuted">{t('physical.empty')}</T>
      ) : (
        <>
          <View style={styles.measures}>
            {PHYSICAL_METRICS.map((metric) => {
              const summary = summarizeMetric(tests, metric.key);
              const name = t(`physical.metric.${metric.key}`);
              return (
                <Fact
                  key={metric.key}
                  value={summary ? show(summary.latest.value, metric.unit) : '—'}
                  label={
                    summary?.change != null
                      ? `${name}, ${t('physical.sinceLast', { change: change(summary.change, metric.unit) })}`
                      : name
                  }
                />
              );
            })}
          </View>
          <DataTable
            columns={[
              {
                key: 'date',
                label: t('matches.date'),
                flex: 2,
                render: (a) => <Cell>{shortDate(a.date, locale)}</Cell>,
                sortValue: (a) => a.date,
              },
              ...PHYSICAL_METRICS.map(
                (metric): Column<Assessment> => ({
                  key: metric.key,
                  label: t(`physical.metric.${metric.key}`),
                  flex: 2,
                  align: 'right',
                  render: (a) => (
                    <Cell>{a.values[metric.key] === undefined ? '—' : show(a.values[metric.key]!, metric.unit)}</Cell>
                  ),
                }),
              ),
            ]}
            rows={[...tests].reverse()}
            rowHeight={30}
            keyOf={(a) => a.id}
            rowLabel={(a) => `${t('physical.edit')}: ${shortDate(a.date, locale)}`}
            onRowPress={(a) => measure(a.id)}
            actions={[{ icon: Trash2, label: t('common.delete'), danger: true, onPress: remove }]}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { flex: 1 },
  panes: { flex: 1, flexDirection: 'row' },
  roster: { paddingTop: 12, paddingBottom: 24, paddingHorizontal: 24, gap: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  search: { flexGrow: 1, flexBasis: 180, maxWidth: 260 },
  profile: { flexGrow: 0, width: 392, borderLeftWidth: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingHorizontal: 24 },
  heroNumber: { lineHeight: 80 },
  body: { paddingTop: 16, paddingBottom: 24, paddingHorizontal: 24, gap: 18 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  factCell: { width: '25%', paddingRight: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barCell: { flex: 1, minWidth: 0, maxWidth: 64, alignItems: 'center', gap: 2 },
  bar: { width: '100%', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  physical: { gap: 4 },
  measures: { flexDirection: 'row', gap: 32, marginBottom: 6 },
});
