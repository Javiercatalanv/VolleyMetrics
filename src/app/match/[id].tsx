import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ClipboardList, ExternalLink, Pencil, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { DesktopMatches } from '@/components/desktop/matches';
import { Jersey } from '@/components/jersey';
import { LostPointSources } from '@/components/lost-point-sources';
import { PointSources } from '@/components/point-sources';
import { SanctionCards } from '@/components/sanction-cards';
import { ScoreTable } from '@/components/score-table';
import { SkillStats } from '@/components/skill-stats';
import { StatTile } from '@/components/stat-tile';
import { IconButton } from '@/components/ui/button';
import { Columns } from '@/components/ui/columns';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { ChoiceChips } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, Divider, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop, useWideLayout } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useRallyLog } from '@/hooks/use-rally-log';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatEfficiency } from '@/lib/format';
import { ralliesOf } from '@/lib/rallies';
import { filterRallies } from '@/lib/skill-stats';
import { youTubeWatchUrl } from '@/lib/youtube';
import {
  hasSetStats,
  hittingPct,
  lostPoints,
  matchForSet,
  matchResult,
  pointSources,
  points,
  setsLost,
  setsWon,
  sumCauses,
  sumStats,
  totalErrors,
  totalSources,
  unrecordedLost,
  unrecordedPoints,
} from '@/lib/stats';
import { positionLabels } from '@/lib/positions';
import { useTeamStore } from '@/store/useTeamStore';

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // On a computer a match opens beside the list, wherever its link came from.
  if (useDesktop()) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <DesktopMatches matchId={id} />
      </>
    );
  }
  return <PhoneMatchDetail />;
}

function PhoneMatchDetail() {
  const router = useRouter();
  const colors = useColors();
  const wide = useWideLayout();
  const { t, formatDate } = useTranslation();

  const { id } = useLocalSearchParams<{ id: string }>();
  const match = useTeamStore((s) => s.matches.find((m) => m.id === id));
  const players = useTeamStore((s) => s.players);
  const category = useTeamStore((s) => s.categories.find((c) => c.id === match?.categoryId));
  const allVideos = useTeamStore((s) => s.videos);
  const linkedVideos = useMemo(() => allVideos.filter((v) => v.matchId === id), [allVideos, id]);

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  // "all" or a set's index: for a match scored live, every figure below can be read for one set.
  const [view, setView] = useState('all');
  const bySet = !!match && hasSetStats(match);
  const setIndex = bySet && view !== 'all' && Number(view) < match.sets.length ? Number(view) : null;
  const shown = useMemo(
    () => (match && setIndex !== null ? matchForSet(match, setIndex) : match),
    [match, setIndex],
  );

  const boxScore = useMemo(() => {
    if (!shown) return [];
    return shown.stats
      .map((stat) => ({ stat, player: playerById.get(stat.playerId) }))
      .filter((row): row is { stat: (typeof shown.stats)[number]; player: NonNullable<typeof row.player> } =>
        Boolean(row.player),
      )
      .sort((a, b) => points(b.stat) - points(a.stat) || a.player.number - b.player.number);
  }, [shown, playerById]);

  const totals = useMemo(() => sumStats(shown?.stats ?? []), [shown]);

  // A match scored live keeps its rallies: serve and reception are read from them.
  const log = useRallyLog(id);
  const setters = useMemo(
    () => new Set(players.filter((p) => p.positions[0] === 'setter').map((p) => p.id)),
    [players],
  );
  const rallies = useMemo(() => (log ? ralliesOf(log, setters) : []), [log, setters]);
  const shownRallies = useMemo(
    () => (setIndex === null ? rallies : filterRallies(rallies, { setIndex })),
    [rallies, setIndex],
  );

  if (!match || !shown) {
    return (
      <Screen edges={{ top: false, bottom: true }}>
        <EmptyState icon={ClipboardList} title={t('matches.empty')} body={t('matches.emptyBody')} />
      </Screen>
    );
  }

  const result = matchResult(match);
  const sources = pointSources([shown]);
  const lost = lostPoints([shown]);
  const topScorer = boxScore[0];

  // On its side the phone shows the result on one side and the numbers on the other.
  const summaryColumn = (
    <>
    <Card tone="flat" style={styles.summary}>
      <Text variant="caption" color="textMuted">
        {category ? `${category.name} · ` : ''}
        {formatDate(match.date, 'long')} · {t(`matches.venue.${match.venue}`)}
        {match.competition ? ` · ${match.competition}` : ''}
      </Text>
      <Text variant="title" numberOfLines={2}>
        {t('common.vs')} {match.opponent}
      </Text>
      <View style={styles.summaryRow}>
        <Badge label={t(`matches.${result}`)} tone={result} />
        <Text
          variant="stat"
          style={{
            color: result === 'win' ? colors.win : result === 'loss' ? colors.loss : colors.text,
          }}>
          {setsWon(match)}–{setsLost(match)}
        </Text>
      </View>
    </Card>

    <View style={styles.section}>
      <SectionHeader title={t('matches.scoreline')} />
      <Card tone="flat" padded={false}>
        {match.sets.map((set, index) => {
          const won = set.us > set.them;
          return (
            <View key={index}>
              {index > 0 ? <Divider /> : null}
              <View
                accessible
                accessibilityRole="text"
                accessibilityLabel={`${t('matches.set', { n: index + 1 })}: ${t('matches.us')} ${set.us}, ${t('matches.them')} ${set.them}`}
                style={styles.setRow}>
                <Text variant="label" color="textMuted" style={styles.setLabel}>
                  {t('matches.set', { n: index + 1 })}
                </Text>
                <Text
                  variant="heading"
                  style={[styles.setScore, { color: won ? colors.win : colors.textSecondary }]}>
                  {set.us}
                </Text>
                <Text variant="heading" color="textMuted" style={styles.setDash}>
                  –
                </Text>
                <Text
                  variant="heading"
                  style={[styles.setScore, { color: won ? colors.textSecondary : colors.loss }]}>
                  {set.them}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
    </View>

    {/* Only once something is recorded: otherwise every point would read "not recorded". */}
    {totalSources(sources) > 0 ? (
      <PointSources sources={sources} unrecorded={unrecordedPoints(shown)} style={styles.section} />
    ) : null}

    {sumCauses(lost) > 0 ? (
      <LostPointSources lost={lost} unrecorded={unrecordedLost(shown)} style={styles.section} />
    ) : null}

    {shown.sanctions?.length ? (
      <View style={styles.section}>
        <SectionHeader title={t('matches.sanctions')} />
        <Card tone="flat" padded={false}>
          {shown.sanctions.map((card, index) => {
            const player = card.playerId ? playerById.get(card.playerId) : undefined;
            const team = card.team === 'us' ? t('matches.us') : t('matches.them');
            const who =
              card.member === 'player'
                ? player
                  ? `#${player.number} ${player.name}`
                  : card.number
                    ? `#${card.number}`
                    : t('sanctions.member.player')
                : t(`sanctions.member.${card.member}`);
            const when = t('sanctions.at', {
              n: card.setIndex + 1,
              score: `${card.score.us}–${card.score.them}`,
            });
            return (
              <View key={index}>
                {index > 0 ? <Divider /> : null}
                <View
                  accessible
                  accessibilityLabel={`${t(`sanctions.kind.${card.kind}`)}, ${team}, ${who}. ${when}`}
                  style={styles.cardRow}>
                  <SanctionCards kind={card.kind} />
                  <View style={styles.flex}>
                    <Text variant="label" numberOfLines={1}>
                      {t(`sanctions.kind.${card.kind}`)} · {team}
                    </Text>
                    <Text variant="caption" color="textMuted" numberOfLines={1}>
                      {who}
                    </Text>
                  </View>
                  <Text variant="caption" color="textMuted">
                    {when}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      </View>
    ) : null}

    {shown.timeouts?.length ? (
      <View style={styles.section}>
        <SectionHeader title={t('timeout.title')} />
        <Card tone="flat" padded={false}>
          {shown.timeouts.map((call, index) => {
            const team = call.team === 'us' ? t('matches.us') : t('matches.them');
            const when = t('sanctions.at', {
              n: call.setIndex + 1,
              score: `${call.score.us}–${call.score.them}`,
            });
            return (
              <View key={index}>
                {index > 0 ? <Divider /> : null}
                <View
                  accessible
                  accessibilityLabel={`${t('timeout.row', { team })}. ${when}`}
                  style={styles.cardRow}>
                  <Text variant="label" numberOfLines={1} style={styles.flex}>
                    {t('timeout.row', { team })}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {when}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      </View>
    ) : null}

    {linkedVideos.length > 0 ? (
      <View style={styles.section}>
        <SectionHeader title={t('videos.title')} />
        <Card tone="flat" padded={false}>
          {linkedVideos.map((video, index) => (
            <View key={video.id}>
              {index > 0 ? <Divider /> : null}
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${video.title ?? t('videos.untitled')}. ${t('videos.open')}`}
                onPress={() => Linking.openURL(youTubeWatchUrl(video.youtubeId)).catch(() => {})}
                style={({ pressed }) => [styles.cardRow, pressed && { opacity: 0.7 }]}>
                <Text variant="label" numberOfLines={2} style={styles.flex}>
                  {video.title ?? t('videos.untitled')}
                </Text>
                <ExternalLink size={16} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </Card>
      </View>
    ) : null}

    {match.notes ? (
      <View style={styles.section}>
        <SectionHeader title={t('matches.notes')} />
        <Card tone="flat">
          <Text variant="body" color="textSecondary">
            {match.notes}
          </Text>
        </Card>
      </View>
    ) : null}
    </>
  );

  const numbers =
    boxScore.length > 0 || bySet ? (
      // Level with the first column, which has no section gap above it.
      <View style={wide && styles.flushTop}>
        {bySet ? (
          <View style={styles.section}>
            <SectionHeader title={t('matches.bySet')} />
            <ChoiceChips
              accessibilityLabel={t('matches.bySet')}
              value={setIndex === null ? 'all' : String(setIndex)}
              onChange={setView}
              options={[
                { value: 'all', label: t('common.all') },
                ...match.sets.map((_, index) => ({ value: String(index), label: t('matches.set', { n: index + 1 }) })),
              ]}
            />
          </View>
        ) : null}
        <View style={styles.section}>
          <SectionHeader title={t('stats.teamTotals')} />
          <View style={styles.tiles}>
            <StatTile label={t('stat.points')} value={String(points(totals))} />
            <StatTile label={t('stat.kills')} value={String(totals.kills)} />
            <StatTile label={t('stat.tips')} value={String(totals.tips)} />
            <StatTile label={t('stat.blockOuts')} value={String(totals.blockOuts)} />
            <StatTile label={t('stat.aces')} value={String(totals.aces)} />
            <StatTile label={t('stat.blocks')} value={String(totals.blocks)} />
            <StatTile
              label={t('stat.hittingPct')}
              value={formatEfficiency(hittingPct(totals))}
            />
            <StatTile label={t('stat.digs')} value={String(totals.digs)} />
          </View>
        </View>

        {topScorer ? (
          <View style={styles.section}>
            <SectionHeader title={t('matches.topScorer')} />
            <Card style={styles.topScorer}>
              <Jersey number={topScorer.player.number} tone="accent" />
              <View style={styles.flex}>
                <Text variant="heading" numberOfLines={1}>
                  {topScorer.player.name}
                </Text>
                <Text variant="label" color="textSecondary">
                  {t('stat.points')}: {points(topScorer.stat)}
                </Text>
              </View>
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title={t('matches.playerStats')} />
          <View style={styles.boxScore}>
            {boxScore.map(({ player, stat }) => (
              <Card key={player.id} tone="flat" style={styles.playerCard}>
                <View style={styles.playerHeader}>
                  <Jersey number={player.number} size={36} />
                  <View style={styles.flex}>
                    <Text variant="subheading" numberOfLines={1}>
                      {player.name}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {positionLabels(t, player.positions)}
                    </Text>
                  </View>
                  <View style={styles.playerPoints}>
                    <Text variant="stat">{points(stat)}</Text>
                    <Text variant="caption" color="textMuted" uppercase>
                      {t('stat.points')}
                    </Text>
                  </View>
                </View>
                <View style={styles.statGrid}>
                  {(
                    [
                      ['stat.kills', String(stat.kills)],
                      ['stat.tips', String(stat.tips)],
                      ['stat.blockOuts', String(stat.blockOuts)],
                      ['stat.aces', String(stat.aces)],
                      ['stat.blocks', String(stat.blocks)],
                      ['stat.digs', String(stat.digs)],
                      ['stat.assists', String(stat.assists)],
                      ['stat.hittingPct', formatEfficiency(hittingPct(stat))],
                      ['stat.errors', String(totalErrors(stat))],
                    ] as const
                  ).map(([key, value]) => (
                    <View key={key} style={styles.statCell}>
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {t(key)}
                      </Text>
                      <Text variant="subheading" style={styles.tabular}>
                        {value}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>
            ))}
          </View>
        </View>

        <ScoreTable rows={boxScore} style={styles.section} />

        {log ? <SkillStats rallies={shownRallies} playerById={playerById} style={styles.section} /> : null}
      </View>
    ) : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: match.opponent,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon={Share2}
                tone="primary"
                accessibilityLabel={t('matches.share')}
                onPress={() => router.push({ pathname: '/match/share', params: { id: match.id } })}
              />
              <IconButton
                icon={Pencil}
                tone="primary"
                accessibilityLabel={t('matches.edit')}
                onPress={() => router.push({ pathname: '/match/edit', params: { id: match.id } })}
              />
            </View>
          ),
        }}
      />
      <Screen edges={{ top: false, bottom: true }} wide>
        <Columns start={summaryColumn} end={numbers} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  flex: { flex: 1 },
  summary: { gap: Spacing.xs, marginTop: Spacing.sm },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.xs },
  section: { marginTop: Spacing.xl },
  bySetHelp: { marginTop: Spacing.sm },
  flushTop: { marginTop: Spacing.sm - Spacing.xl },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  setLabel: { flex: 1 },
  setScore: { minWidth: 36, textAlign: 'center', fontVariant: ['tabular-nums'] },
  setDash: { width: 16, textAlign: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  topScorer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  boxScore: { gap: Spacing.sm },
  playerCard: { gap: Spacing.md, padding: Spacing.md },
  playerHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  playerPoints: { alignItems: 'flex-end' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  statCell: { minWidth: 72, flexGrow: 1, gap: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
