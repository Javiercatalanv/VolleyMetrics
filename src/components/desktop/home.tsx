import { useRouter } from 'expo-router';
import { CalendarPlus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatPercent, formatSets, shortDate, signed } from '@/lib/format';
import {
  aggregateByPlayer,
  matchResult,
  positiveReceptionPct,
  setsLost,
  setsWon,
  teamForm,
  teamRecord,
  type PlayerAggregate,
} from '@/lib/stats';
import { useCategoryMatches, useTeamStore } from '@/store/useTeamStore';
import type { Match } from '@/types';

import { Cell, DataTable, type Column } from './data-table';
import { OurPoints, TheirPoints } from './point-shares';
import { DButton, EmptyPane, Key, Meter, Num, PageBar, T, TextLink, Title, useOpen, useSideBySide } from './ui';

const sumSets = (match: Match) =>
  match.sets.reduce((sum, set) => ({ us: sum.us + set.us, them: sum.them + set.them }), { us: 0, them: 0 });

/** The most matches the table shows; the rest are one click away. */
const SHOWN = 8;

/**
 * The season at a glance: the record, how close every set was, the latest
 * matches with where the points came from, and who leads each skill.
 */
export function DesktopHome() {
  const router = useRouter();
  const colors = useColors();
  const sideBySide = useSideBySide();
  const { t } = useTranslation();

  const matches = useCategoryMatches();
  // Everyone, not just the current roster: a player who left still scored those points.
  const players = useTeamStore((s) => s.players);

  const newest = useMemo(
    () => [...matches].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [matches],
  );

  const bar = (
    <PageBar
      title={t('tab.home')}
      actions={
        <DButton label={t('live.finished')} icon={CalendarPlus} onPress={() => router.push('/match/edit')} />
      }
    />
  );

  if (matches.length === 0) {
    return (
      <View style={[styles.page, { backgroundColor: colors.background }]}>
        {bar}
        <EmptyPane title={t('matches.empty')} body={t('home.noLeaders')} />
      </View>
    );
  }

  const season = (
    <View style={[styles.season, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Record matches={matches} />
      <SetDifferences matches={newest} />
    </View>
  );

  const latest = (
    <View style={[styles.latest, sideBySide && styles.flex]}>
      <View>
        <View style={styles.titleRow}>
          <Title>{t('matches.title')}</Title>
          <TextLink label={t('home.seeAll')} onPress={() => router.navigate('/matches')} />
        </View>
        <LatestMatches matches={newest.slice(0, SHOWN)} />
      </View>
      <View style={styles.shares}>
        <View style={styles.share}>
          <OurPoints matches={matches} />
        </View>
        <View style={styles.share}>
          <TheirPoints matches={matches} />
        </View>
      </View>
    </View>
  );

  const leaders = (
    <View
      style={[
        sideBySide ? styles.leaders : styles.leadersBelow,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <Title>{t('home.leaders')}</Title>
      <Leaders aggregates={aggregateByPlayer(matches, players)} />
    </View>
  );

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      {bar}
      <ScrollView contentContainerStyle={styles.grow}>
        {season}
        <View style={sideBySide ? styles.columns : undefined}>
          {latest}
          {leaders}
        </View>
      </ScrollView>
    </View>
  );
}

/** Won and lost, as big as it deserves. */
function Record({ matches }: { matches: Match[] }) {
  const colors = useColors();
  const { t } = useTranslation();
  const record = teamRecord(matches);
  const { streak } = teamForm(matches);
  const points = matches.map(sumSets).reduce(
    (sum, p) => ({ us: sum.us + p.us, them: sum.them + p.them }),
    { us: 0, them: 0 },
  );
  const figure = `${record.wins}–${record.losses}${record.draws ? `–${record.draws}` : ''}`;
  const size = figure.length <= 3 ? 128 : figure.length <= 4 ? 100 : figure.length <= 5 ? 84 : 60;
  return (
    <View style={[styles.record, { backgroundColor: colors.primary }]}>
      <T size={14} weight="semibold" tint={colors.onPrimary}>
        {record.played === 1 ? t('desktop.playedOne') : t('desktop.playedCount', { count: record.played })}
      </T>
      <T
        size={size}
        weight="display"
        tint={colors.onPrimary}
        accessibilityLabel={`${t('home.wins')}: ${record.wins}. ${t('home.losses')}: ${record.losses}`}
        style={{ lineHeight: Math.round(size * 0.9), letterSpacing: -2 }}>
        {figure}
      </T>
      <View>
        {streak && streak.length >= 2 ? (
          <T size={14} weight="semibold" tint={colors.onPrimary}>
            {t(`form.streak.${streak.result}`, { count: streak.length })}
          </T>
        ) : null}
        <T tint={colors.onBoardMuted}>
          {t('desktop.seasonLine', {
            sets: `${record.setsWon}–${record.setsLost}`,
            points: `${points.us}–${points.them}`,
          })}
        </T>
      </View>
    </View>
  );
}

const UP = 76;
const DOWN = 58;
const MATCH_WIDTH = 104;

/** Every set as a bar: up by what we won it by, down by what we lost it by. */
function SetDifferences({ matches }: { matches: Match[] }) {
  const colors = useColors();
  const { t, locale } = useTranslation();
  const go = useOpen();
  const [width, setWidth] = useState(0);

  // The latest that fit, oldest on the left, so the season reads left to right.
  const shown = matches.slice(0, Math.min(8, Math.max(1, Math.floor(width / MATCH_WIDTH)))).reverse();
  const diffs = shown.flatMap((m) => m.sets.map((s) => s.us - s.them));
  // One scale for all, and never so tall that a two-point set fills the chart.
  const scale = Math.min(8, UP / Math.max(1, ...diffs), DOWN / Math.max(1, ...diffs.map((d) => -d)));

  return (
    <View style={styles.differences}>
      <View style={styles.titleRow}>
        <Title>{t('desktop.setDiff')}</Title>
        <View style={styles.keys}>
          <Key color={colors.primary} label={t('desktop.setWon')} />
          <Key color={colors.chartNeutral} label={t('desktop.setLost')} />
        </View>
      </View>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.chart}>
        {width === 0
          ? null
          : shown.map((match) => {
              const result = matchResult(match);
              const score = `${setsWon(match)}–${setsLost(match)}`;
              return (
                <Pressable
                  key={match.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('common.vs')} ${match.opponent}, ${shortDate(match.date, locale)}, ${t(`matches.${result}`)} ${score}: ${formatSets(match.sets)}`}
                  onPress={() => go.match(match.id)}
                  style={({ hovered }) => [styles.match, hovered && { backgroundColor: colors.surfaceAlt }]}>
                  <View style={styles.bars}>
                    {match.sets.map((set, index) => {
                      const diff = set.us - set.them;
                      const height = Math.max(2, Math.abs(diff) * scale);
                      return (
                        <View key={index} style={styles.bar}>
                          <View style={[styles.up, { height: UP + 15 }]}>
                            {diff > 0 ? (
                              <>
                                <T size={11} color="textSecondary">
                                  {signed(diff)}
                                </T>
                                <View style={[styles.upBar, { height, backgroundColor: colors.primary }]} />
                              </>
                            ) : null}
                          </View>
                          <View style={[styles.down, { height: DOWN + 15, borderColor: colors.borderStrong }]}>
                            {diff < 0 ? (
                              <>
                                <View style={[styles.downBar, { height, backgroundColor: colors.chartNeutral }]} />
                                <T size={11} color="textSecondary">
                                  {signed(diff)}
                                </T>
                              </>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <T weight="semibold" numberOfLines={1} style={styles.rival}>
                    {match.opponent}
                  </T>
                  <T size={12} color="textMuted" numberOfLines={1}>
                    {shortDate(match.date, locale)} ·{' '}
                    <T size={12} weight="semibold" color={result === 'win' ? 'win' : result === 'loss' ? 'loss' : 'textSecondary'}>
                      {score}
                    </T>
                  </T>
                </Pressable>
              );
            })}
      </View>
    </View>
  );
}

function LatestMatches({ matches }: { matches: Match[] }) {
  const { t, locale } = useTranslation();
  const go = useOpen();
  const columns: Column<Match>[] = [
    { key: 'date', label: t('matches.date'), width: 76, render: (m) => <Cell>{shortDate(m.date, locale)}</Cell> },
    {
      key: 'opponent',
      label: t('matches.opponent'),
      flex: 3,
      render: (m) => (
        <T weight="semibold" numberOfLines={1}>
          {m.opponent}
        </T>
      ),
    },
    { key: 'venue', label: t('matches.venue'), width: 80, render: (m) => <Cell>{t(`matches.venue.${m.venue}`)}</Cell> },
    { key: 'result', label: t('desktop.result'), width: 112, render: (m) => <ResultText match={m} /> },
    { key: 'sets', label: t('matches.sets'), flex: 4, render: (m) => <Cell secondary>{formatSets(m.sets)}</Cell> },
    {
      key: 'points',
      label: t('desktop.points'),
      width: 90,
      align: 'right',
      render: (m) => {
        const p = sumSets(m);
        return <Cell>{`${p.us}–${p.them}`}</Cell>;
      },
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={matches}
      minWidth={620}
      keyOf={(m) => m.id}
      rowLabel={(m) =>
        `${shortDate(m.date, locale)}, ${t('common.vs')} ${m.opponent}, ${t(`matches.${matchResult(m)}`)} ${setsWon(m)}–${setsLost(m)}`
      }
      onRowPress={(m) => go.match(m.id)}
    />
  );
}

/** "Ganado 3–1", in the result's colour. */
export function ResultText({ match }: { match: Match }) {
  const { t } = useTranslation();
  const result = matchResult(match);
  return (
    <T weight="semibold" color={result === 'draw' ? 'textSecondary' : result} numberOfLines={1}>
      {t(`matches.${result}`)} {setsWon(match)}–{setsLost(match)}
    </T>
  );
}

/** The top three in each skill. */
function Leaders({ aggregates }: { aggregates: PlayerAggregate[] }) {
  const colors = useColors();
  const { t, locale } = useTranslation();
  const go = useOpen();
  const plain = (value: number) => String(value);
  const groups: { title: string; value: (a: PlayerAggregate) => number | null; show: (value: number) => string }[] = [
    { title: t('stat.points'), value: (a) => a.points, show: plain },
    { title: t('stat.blocks'), value: (a) => a.totals.blocks, show: plain },
    { title: t('stat.aces'), value: (a) => a.totals.aces, show: plain },
    {
      title: t('desktop.positiveReception'),
      value: (a) => positiveReceptionPct(a.totals),
      show: (value) => formatPercent(value, locale),
    },
  ];
  const ranked = groups
    .map((group) => ({
      ...group,
      top: aggregates
        .flatMap((a) => {
          const value = group.value(a);
          return value ? [{ player: a.player, value }] : [];
        })
        .sort((a, b) => b.value - a.value)
        .slice(0, 3),
    }))
    .filter((group) => group.top.length > 0);

  if (ranked.length === 0) return <T color="textMuted">{t('home.noLeaders')}</T>;
  return (
    <View style={styles.groups}>
      {ranked.map((group) => (
        <View key={group.title}>
          <T size={12} weight="semibold" color="textMuted">
            {group.title}
          </T>
          {group.top.map(({ player, value }, index) => (
            <Pressable
              key={player.id}
              accessibilityRole="button"
              onPress={() => go.player(player.id)}
              style={({ hovered }) => hovered && { backgroundColor: colors.surfaceAlt }}>
              <Meter
                leading={<Num>{player.number}</Num>}
                label={player.name}
                labelWidth={112}
                display={group.show(value)}
                value={value}
                max={group.top[0].value}
                color={index === 0 ? colors.primary : colors.chart2}
                strong={index === 0}
              />
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { flex: 1 },
  grow: { flexGrow: 1 },
  season: { flexDirection: 'row', minHeight: 252, borderBottomWidth: 1 },
  record: { width: 264, paddingVertical: 20, paddingHorizontal: 24, justifyContent: 'space-between' },
  differences: { flex: 1, minWidth: 0, paddingTop: 14, paddingBottom: 10, paddingHorizontal: 24, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  keys: { flexDirection: 'row', gap: 16 },
  chart: { flex: 1, flexDirection: 'row' },
  match: { flex: 1, maxWidth: 180, minWidth: 0, alignItems: 'center', borderRadius: 6, paddingVertical: 2 },
  bars: { flexDirection: 'row', gap: 2 },
  bar: { width: 17 },
  up: { alignItems: 'center', justifyContent: 'flex-end' },
  upBar: { width: '100%', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  down: { alignItems: 'center', borderTopWidth: 1 },
  downBar: { width: '100%', borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  rival: { maxWidth: '100%', paddingHorizontal: 4 },
  columns: { flexDirection: 'row', flexGrow: 1 },
  latest: { paddingTop: 16, paddingBottom: 20, paddingHorizontal: 24, gap: 24, justifyContent: 'space-between' },
  shares: { flexDirection: 'row', gap: 32 },
  share: { flex: 1, minWidth: 0 },
  leaders: { width: 348, paddingTop: 16, paddingBottom: 20, paddingHorizontal: 24, gap: 12, borderLeftWidth: 1 },
  leadersBelow: { paddingVertical: 20, paddingHorizontal: 24, gap: 12, borderTopWidth: 1 },
  groups: { flex: 1, gap: 14, justifyContent: 'space-between' },
});
