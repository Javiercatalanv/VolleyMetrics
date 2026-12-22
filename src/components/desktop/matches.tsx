import { useRouter } from 'expo-router';
import { CalendarPlus, ExternalLink, Pencil, Share2, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SanctionCards } from '@/components/sanction-cards';
import { SkillStats } from '@/components/skill-stats';
import { useToast } from '@/components/ui/toast';
import { useRallyLog } from '@/hooks/use-rally-log';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatEfficiency, formatPercent, shortDate } from '@/lib/format';
import { ralliesOf } from '@/lib/rallies';
import { findIn } from '@/lib/search';
import { filterRallies } from '@/lib/skill-stats';
import {
  hasSetStats,
  hittingPct,
  matchForSet,
  matchResult,
  performanceScore,
  points,
  positiveReceptionPct,
  setsLost,
  setsWon,
  sumStats,
  totalErrors,
  type Result,
} from '@/lib/stats';
import { youTubeWatchUrl } from '@/lib/youtube';
import { useCategoryMatches, useTeamStore } from '@/store/useTeamStore';
import type { Match, Player, PlayerMatchStat } from '@/types';

import { Cell, DataTable, type Column } from './data-table';
import { LostCauses, OurPoints, TheirPoints } from './point-shares';
import { DButton, EmptyPane, Input, PageBar, PlayerName, Segmented, T, Title, useOpen, useSideBySide } from './ui';

type Filter = 'all' | 'win' | 'loss';

/**
 * Every match on the left, the picked one on the right: going from one to the
 * next never leaves the page. `matchId` comes from the address.
 */
export function DesktopMatches({ matchId }: { matchId?: string }) {
  const router = useRouter();
  const colors = useColors();
  const { t, locale } = useTranslation();
  const go = useOpen();
  const sideBySide = useSideBySide();

  const allMatches = useTeamStore((s) => s.matches);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);
  const matches = useCategoryMatches();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  // A match opened from elsewhere may belong to another squad: go to that one, once.
  useEffect(() => {
    const target = allMatches.find((m) => m.id === matchId);
    if (target) setActiveCategory(target.categoryId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  const count = (result: Result) => matches.filter((m) => matchResult(m) === result).length;
  const shown = matches.filter(
    (m) =>
      (filter === 'all' || matchResult(m) === filter) &&
      (!query.trim() || findIn(m.opponent, query) || findIn(m.competition ?? '', query)),
  );
  // The one asked for, even if the filter hides it from the list; otherwise the newest listed.
  const picked = matches.find((m) => m.id === matchId) ?? shown[0];

  const bar = (
    <PageBar
      title={t('matches.title')}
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

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      {bar}
      <View style={styles.panes}>
        <View
          style={[
            styles.list,
            !sideBySide && styles.listNarrow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.filters, { borderColor: colors.border }]}>
            <Input
              label={t('desktop.searchMatches')}
              placeholder={t('desktop.searchMatches')}
              value={query}
              onChange={setQuery}
            />
            <Segmented<Filter>
              stretch
              label={t('desktop.result')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: `${t('common.all')} ${matches.length}` },
                { value: 'win', label: `${t('desktop.wins')} ${count('win')}` },
                { value: 'loss', label: `${t('desktop.losses')} ${count('loss')}` },
              ]}
            />
          </View>
          <ScrollView>
            {shown.length === 0 ? (
              <T color="textMuted" style={styles.none}>
                {t('desktop.noMatchesFound')}
              </T>
            ) : null}
            {shown.map((m) => {
              const result = matchResult(m);
              const selected = m.id === picked?.id;
              const score = `${setsWon(m)}–${setsLost(m)}`;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${t('common.vs')} ${m.opponent}, ${shortDate(m.date, locale)}, ${t(`matches.${result}`)} ${score}`}
                  onPress={() => go.match(m.id)}
                  style={({ hovered }) => [
                    styles.item,
                    { borderColor: colors.border },
                    selected
                      ? { backgroundColor: colors.selected }
                      : hovered && { backgroundColor: colors.surfaceAlt },
                  ]}>
                  <View style={styles.itemRow}>
                    <T size={14} weight="semibold" numberOfLines={1} style={styles.flex}>
                      {m.opponent}
                    </T>
                    <T size={18} weight="display" color={result === 'draw' ? 'textSecondary' : result}>
                      {score}
                    </T>
                  </View>
                  <View style={styles.itemRow}>
                    <T size={12} color="textSecondary" numberOfLines={1}>
                      {shortDate(m.date, locale)} · {t(`matches.venue.${m.venue}`)}
                    </T>
                    <T size={12} color="textSecondary" numberOfLines={1} style={styles.shrink}>
                      {m.competition ?? ''}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        {/* Keyed by match, so each opens on its totals, scrolled to the top. */}
        {picked ? <MatchDetail key={picked.id} match={picked} /> : <View style={styles.flex} />}
      </View>
    </View>
  );
}

interface Line {
  player: Player;
  stat: PlayerMatchStat;
}

/** A match in full: every set, every player, and where the points went. */
function MatchDetail({ match }: { match: Match }) {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { t, locale, formatDate } = useTranslation();
  const players = useTeamStore((s) => s.players);
  const videos = useTeamStore((s) => s.videos);
  const removeMatch = useTeamStore((s) => s.removeMatch);
  const restoreMatch = useTeamStore((s) => s.restoreMatch);

  // "all" or a set's index: for a match scored live, every figure below can be read for one set.
  const [view, setView] = useState('all');
  const bySet = hasSetStats(match);
  const setIndex = bySet && view !== 'all' ? Number(view) : null;
  const shown = useMemo(() => (setIndex === null ? match : matchForSet(match, setIndex)), [match, setIndex]);

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const lines = useMemo<Line[]>(
    () =>
      shown.stats
        .flatMap((stat) => {
          const player = playerById.get(stat.playerId);
          return player ? [{ player, stat }] : [];
        })
        .sort((a, b) => points(b.stat) - points(a.stat) || a.player.number - b.player.number),
    [shown, playerById],
  );

  // A match scored live keeps its rallies: serve and reception are read from them.
  const log = useRallyLog(match.id);
  const rallies = useMemo(() => {
    if (!log) return [];
    const all = ralliesOf(log, new Set(players.filter((p) => p.positions[0] === 'setter').map((p) => p.id)));
    return setIndex === null ? all : filterRallies(all, { setIndex });
  }, [log, players, setIndex]);

  const result = matchResult(match);
  const linked = videos.filter((v) => v.matchId === match.id);

  const remove = () => {
    removeMatch(match.id);
    toast({ message: t('matches.deleted'), actionLabel: t('common.undo'), onAction: () => restoreMatch(match) });
  };

  const views = [
    { value: 'all', label: t('desktop.match') },
    ...match.sets.map((_, index) => ({ value: String(index), label: t('matches.set', { n: index + 1 }) })),
  ];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.detail}>
      <View style={styles.heading}>
        <T size={56} weight="display" color={result === 'draw' ? 'text' : result} style={styles.score}>
          {setsWon(match)}–{setsLost(match)}
        </T>
        <View style={styles.headingText}>
          <Title size={26}>{`${t('common.vs')} ${match.opponent}`}</Title>
          <T color="textSecondary" numberOfLines={2}>
            {[formatDate(match.date, 'long'), t(`matches.venue.${match.venue}`), match.competition]
              .filter(Boolean)
              .join(' · ')}
          </T>
        </View>
        <DButton
          label={t('common.delete')}
          icon={Trash2}
          iconOnly
          danger
          onPress={remove}
        />
        <DButton
          label={t('desktop.share')}
          icon={Share2}
          onPress={() => router.push({ pathname: '/match/share', params: { id: match.id } })}
        />
        <DButton
          label={t('common.edit')}
          icon={Pencil}
          onPress={() => router.push({ pathname: '/match/edit', params: { id: match.id } })}
        />
      </View>

      <SetsTable match={match} />

      {lines.length > 0 || bySet ? (
        <View>
          <View style={styles.titleRow}>
            <Title>{t('matches.playerStats')}</Title>
            {bySet ? <Segmented label={t('matches.bySet')} value={view} onChange={setView} options={views} /> : null}
          </View>
          <BoxScore lines={lines} />
        </View>
      ) : null}

      <View style={styles.shares}>
        <View style={styles.flex}>
          <OurPoints matches={[shown]} height={24} />
        </View>
        <View style={styles.flex}>
          <TheirPoints matches={[shown]} height={24} />
        </View>
      </View>

      {match.notes ? (
        <View>
          <Title>{t('matches.notes')}</Title>
          <T size={14} color="textSecondary" style={styles.notes}>
            {match.notes}
          </T>
        </View>
      ) : null}

      <View style={styles.shares}>
        <View style={[styles.flex, styles.stack]}>
          {shown.sanctions?.length ? (
            <Events
              title={t('matches.sanctions')}
              rows={shown.sanctions.map((card) => {
                const player = card.playerId ? playerById.get(card.playerId) : undefined;
                return {
                  leading: <SanctionCards kind={card.kind} size={16} />,
                  text: [
                    t(`sanctions.kind.${card.kind}`),
                    card.team === 'us' ? t('matches.us') : match.opponent,
                    card.member !== 'player'
                      ? t(`sanctions.member.${card.member}`)
                      : player
                        ? `#${player.number} ${player.name}`
                        : card.number
                          ? `#${card.number}`
                          : t('sanctions.member.player'),
                  ].join(' · '),
                  when: t('sanctions.at', { n: card.setIndex + 1, score: `${card.score.us}–${card.score.them}` }),
                };
              })}
            />
          ) : null}
          {shown.timeouts?.length ? (
            <Events
              title={t('timeout.title')}
              rows={shown.timeouts.map((call) => ({
                text: call.team === 'us' ? t('matches.us') : match.opponent,
                when: t('sanctions.at', { n: call.setIndex + 1, score: `${call.score.us}–${call.score.them}` }),
              }))}
            />
          ) : null}
          {linked.length > 0 ? (
            <View>
              <Title>{t('videos.title')}</Title>
              {linked.map((video) => (
                <Pressable
                  key={video.id}
                  accessibilityRole="link"
                  accessibilityLabel={`${video.title ?? t('videos.untitled')}. ${t('videos.open')}`}
                  onPress={() => Linking.openURL(youTubeWatchUrl(video.youtubeId)).catch(() => {})}
                  style={({ hovered }) => [
                    styles.event,
                    { borderColor: colors.border },
                    hovered && { backgroundColor: colors.surfaceAlt },
                  ]}>
                  <T numberOfLines={1} style={styles.flex}>
                    {video.title ?? t('videos.untitled')}
                  </T>
                  <ExternalLink size={14} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.flex}>
          <LostCauses matches={[shown]} />
        </View>
      </View>

      {log ? <SkillStats rallies={rallies} playerById={playerById} /> : null}
      <T size={12} color="textMuted">
        {t('score.title')}: {t('score.hint')}. {t('score.footnote', {
          pct: formatPercent(positiveReceptionPct(sumStats(shown.stats)), locale),
        })}
      </T>
    </ScrollView>
  );
}

/** The scoreboard sheet: both teams, set by set, over how we played each one. */
function SetsTable({ match }: { match: Match }) {
  const { t, locale } = useTranslation();
  const bySet = hasSetStats(match);
  const totals = [
    ...match.sets.map((_, i) => (bySet ? sumStats(match.setStats![i].stats) : null)),
    match.stats.length > 0 ? sumStats(match.stats) : null,
  ];

  interface SetRow {
    key: string;
    label: string;
    cells: { text: string; color?: 'win' | 'loss' | 'textMuted' | 'text'; big?: boolean }[];
  }
  const team = (side: 'us' | 'them'): SetRow => ({
    key: side,
    label: side === 'us' ? t('matches.us') : match.opponent,
    cells: [
      ...match.sets.map((set) => {
        const other = side === 'us' ? set.them : set.us;
        return {
          text: String(set[side]),
          big: true,
          color: set[side] > other ? (side === 'us' ? ('win' as const) : ('loss' as const)) : ('textMuted' as const),
        };
      }),
      { text: String(side === 'us' ? setsWon(match) : setsLost(match)), big: true, color: 'text' as const },
    ],
  });
  const measure = (key: string, label: string, show: (s: NonNullable<(typeof totals)[number]>) => string): SetRow => ({
    key,
    label,
    cells: totals.map((s) => ({ text: s ? show(s) : '—' })),
  });
  const rows = [
    team('us'),
    team('them'),
    ...(totals.some(Boolean)
      ? [
          measure('hitting', t('stat.hittingPct'), (s) => formatEfficiency(hittingPct(s))),
          measure('reception', t('desktop.positiveReception'), (s) => formatPercent(positiveReceptionPct(s), locale)),
          measure('errors', t('desktop.ourErrors'), (s) => String(totalErrors(s))),
        ]
      : []),
  ];
  const columns: Column<SetRow>[] = [
    {
      key: 'label',
      label: ' ',
      flex: 2.4,
      render: (r) => (
        <T weight="semibold" numberOfLines={1}>
          {r.label}
        </T>
      ),
    },
    ...[...match.sets.map((_, i) => t('matches.set', { n: i + 1 })), t('desktop.match')].map(
      (label, index): Column<SetRow> => ({
        key: String(index),
        label,
        align: 'right',
        render: (r) => {
          const cell = r.cells[index];
          return cell.big ? (
            <T size={24} weight="display" color={cell.color}>
              {cell.text}
            </T>
          ) : (
            <Cell>{cell.text}</Cell>
          );
        },
      }),
    ),
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowHeight={32}
      minWidth={420}
      keyOf={(r) => r.key}
      rowLabel={(r) => `${r.label}: ${r.cells.map((c) => c.text).join(', ')}`}
    />
  );
}

/** Every player's line in one table: compared down the page, not card by card. */
function BoxScore({ lines }: { lines: Line[] }) {
  const { t, locale } = useTranslation();
  const go = useOpen();
  const total = sumStats(lines.map((l) => l.stat));
  const figure = (
    key: string,
    label: TranslationKey,
    value: (s: PlayerMatchStat | typeof total) => number | null,
    show: (value: number | null) => string = (v) => String(v ?? 0),
    extra: Partial<Column<Line>> = {},
  ): Column<Line> => ({
    key,
    label: t(label),
    align: 'right',
    render: ({ stat }) => <Cell>{show(value(stat))}</Cell>,
    // Players with no value sort below everyone who has one.
    sortValue: ({ stat }) => value(stat) ?? Number.NEGATIVE_INFINITY,
    total: show(value(total)),
    ...extra,
  });
  const columns: Column<Line>[] = [
    {
      key: 'player',
      label: t('desktop.player'),
      flex: 4.8,
      render: ({ player }) => <PlayerName number={player.number} name={player.name} />,
      sortValue: ({ player }) => player.name,
      total: t('desktop.team'),
    },
    figure('points', 'stat.points', points, undefined, {
      flex: 1.5,
      render: ({ stat }) => <Cell strong>{points(stat)}</Cell>,
    }),
    figure('kills', 'report.col.kills', (s) => s.kills),
    figure('tips', 'report.col.tips', (s) => s.tips),
    figure('blockOuts', 'report.col.blockOuts', (s) => s.blockOuts),
    figure('aces', 'report.col.aces', (s) => s.aces),
    figure('blocks', 'report.col.blocks', (s) => s.blocks),
    figure('digs', 'report.col.digs', (s) => s.digs),
    figure('assists', 'report.col.assists', (s) => s.assists),
    figure('errors', 'report.col.errors', totalErrors),
    figure('hitting', 'report.col.hitting', hittingPct, formatEfficiency, { flex: 1.3 }),
    figure('positive', 'desktop.col.positive', positiveReceptionPct, (v) => formatPercent(v, locale), { flex: 1.3 }),
    figure('score', 'desktop.col.score', performanceScore, undefined, { flex: 1.2 }),
  ];
  return (
    <DataTable
      columns={columns}
      rows={lines}
      rowHeight={32}
      minWidth={740}
      keyOf={(l) => l.player.id}
      rowLabel={(l) => `${l.player.number} ${l.player.name}, ${t('stat.points')}: ${points(l.stat)}`}
      onRowPress={(l) => go.player(l.player.id)}
      initialSort={{ key: 'points', direction: 'desc' }}
      empty={t('stats.emptyBody')}
    />
  );
}

function Events({ title, rows }: { title: string; rows: { leading?: React.ReactNode; text: string; when: string }[] }) {
  const colors = useColors();
  return (
    <View>
      <Title>{title}</Title>
      {rows.map((row, index) => (
        <View key={index} style={[styles.event, { borderColor: colors.border }]}>
          {row.leading}
          <T numberOfLines={1} style={styles.flex}>
            {row.text}
          </T>
          <T size={12} color="textMuted">
            {row.when}
          </T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  page: { flex: 1 },
  panes: { flex: 1, flexDirection: 'row' },
  list: { width: 304, borderRightWidth: 1 },
  listNarrow: { width: 248 },
  filters: { gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1 },
  none: { padding: 16 },
  item: { gap: 2, paddingVertical: 9, paddingHorizontal: 16, borderBottomWidth: 1 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detail: { paddingTop: 16, paddingBottom: 32, paddingHorizontal: 24, gap: 18, maxWidth: 1240 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  headingText: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 },
  score: { lineHeight: 54, marginRight: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32 },
  shares: { flexDirection: 'row', gap: 32 },
  stack: { gap: 18 },
  notes: { marginTop: 4 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34, borderBottomWidth: 1 },
});
