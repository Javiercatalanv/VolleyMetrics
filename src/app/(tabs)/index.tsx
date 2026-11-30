import { useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategorySwitcher } from '@/components/category-switcher';
import { BarList, type BarDatum } from '@/components/charts/bar-list';
import { MatchTable, NewMatchButtons } from '@/components/desktop/match-table';
import { FormStrip } from '@/components/form-strip';
import { Jersey } from '@/components/jersey';
import { LiveBanner } from '@/components/live-banner';
import { MatchRow } from '@/components/match-row';
import { ScreenHeader } from '@/components/screen-header';
import { StatTile } from '@/components/stat-tile';
import { Button, IconButton } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop, useDockInset } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatPercent } from '@/lib/format';
import { RECENT_MATCHES, aggregateByPlayer, rankAggregates, teamRecord } from '@/lib/stats';
import {
  useActiveCategory,
  useCategoryMatches,
  useCategoryPlayers,
  useTeamStore,
} from '@/store/useTeamStore';

export default function HomeScreen() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const dockInset = useDockInset();
  const desktop = useDesktop();

  const category = useActiveCategory();
  const roster = useCategoryPlayers();
  const matches = useCategoryMatches();
  // Everyone, not just the current roster: a player who left still scored those points.
  const players = useTeamStore((s) => s.players);

  const record = useMemo(() => teamRecord(matches), [matches]);

  const { pointsFor, pointsAgainst } = useMemo(() => {
    let us = 0;
    let them = 0;
    for (const match of matches) {
      for (const set of match.sets) {
        us += set.us;
        them += set.them;
      }
    }
    return { pointsFor: us, pointsAgainst: them };
  }, [matches]);

  // The store lists newest first already; sorted anyway so this never depends on it.
  // A computer has room for twice as many.
  const recentCount = desktop ? RECENT_MATCHES * 2 : RECENT_MATCHES;
  const recent = useMemo(
    () =>
      [...matches]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, recentCount),
    [matches, recentCount],
  );

  const leaders = useMemo<BarDatum[]>(() => {
    const ranked = rankAggregates(aggregateByPlayer(matches, players), 'points').slice(0, 3);
    return ranked.map((entry) => ({
      id: entry.player.id,
      label: entry.player.name,
      display: String(entry.points),
      value: entry.points,
      leading: <Jersey number={entry.player.number} size={28} />,
    }));
  }, [matches, players]);

  if (desktop) {
    // A dashboard: the season in one row of numbers, then the latest matches
    // beside the form and the leaders. Squads and settings live in the sidebar.
    return (
      <Screen edges={{ top: true, bottom: false }} wide>
        <ScreenHeader
          title={category?.name ?? t('home.greeting')}
          subtitle={t('home.rosterCount', { count: roster.length })}
          action={<NewMatchButtons />}
        />
        <LiveBanner />
        <View style={styles.kpis}>
          <StatTile label={t('home.wins')} value={String(record.wins)} valueColor="win" />
          <StatTile label={t('home.losses')} value={String(record.losses)} valueColor="loss" />
          <StatTile label={t('home.winRate')} value={formatPercent(record.winRate, locale)} />
          <StatTile
            label={t('home.sets')}
            value={`${record.setsWon}–${record.setsLost}`}
            hint={t('home.played', { count: record.played })}
          />
          <StatTile
            label={t('home.points')}
            value={`${pointsFor}–${pointsAgainst}`}
            hint={t('home.pointsHint')}
          />
        </View>
        <View style={styles.dashboard}>
          <View style={styles.main}>
            <SectionHeader
              title={t('home.recent')}
              action={
                <Button label={t('home.seeAll')} variant="ghost" onPress={() => router.push('/matches')} />
              }
            />
            <MatchTable
              matches={recent}
              compact
              empty={
                <Text variant="body" color="textMuted">
                  {t('matches.emptyBody')}
                </Text>
              }
            />
          </View>
          <View style={styles.side}>
            {record.played > 0 ? (
              <View>
                <SectionHeader title={t('form.title')} />
                <Card tone="flat">
                  <FormStrip matches={matches} />
                </Card>
              </View>
            ) : null}
            <View>
              <SectionHeader title={t('home.leaders')} />
              <Card tone="flat">
                <BarList data={leaders} emptyLabel={t('home.noLeaders')} />
              </Card>
            </View>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={{ top: true, bottom: false }} bottomInset={dockInset}>
      <ScreenHeader
        title={category?.name ?? t('home.greeting')}
        subtitle={t('home.rosterCount', { count: roster.length })}
        action={
          <IconButton
            icon={Settings}
            accessibilityLabel={t('common.settings')}
            onPress={() => router.push('/settings')}
          />
        }
      />

      <CategorySwitcher />

      <LiveBanner />

      <SectionHeader title={t('home.record')} />
      <View style={styles.tiles}>
        <StatTile label={t('home.wins')} value={String(record.wins)} valueColor="win" />
        <StatTile label={t('home.losses')} value={String(record.losses)} valueColor="loss" />
        <StatTile label={t('home.winRate')} value={formatPercent(record.winRate, locale)} />
      </View>
      <View style={styles.tiles}>
        <StatTile
          label={t('home.sets')}
          value={`${record.setsWon}–${record.setsLost}`}
          hint={t('home.played', { count: record.played })}
          style={styles.wideTile}
        />
        <StatTile
          label={t('home.points')}
          value={`${pointsFor}–${pointsAgainst}`}
          hint={t('home.pointsHint')}
          style={styles.wideTile}
        />
      </View>

      {record.played > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('form.title')} />
          <FormStrip matches={matches} />
        </View>
      ) : null}

      {recent.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader
            title={t('home.recent')}
            action={
              <Button
                label={t('home.seeAll')}
                variant="ghost"
                onPress={() => router.push('/matches')}
              />
            }
          />
          <View style={styles.recent}>
            {recent.map((match) => (
              <MatchRow key={match.id} match={match} onPress={() => router.push(`/match/${match.id}`)} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('home.leaders')} />
        <Card tone="flat">
          <BarList data={leaders} emptyLabel={t('home.noLeaders')} />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  section: { marginTop: Spacing.xl },
  wideTile: { minWidth: 140 },
  recent: { gap: Spacing.sm },
  kpis: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.xxl },
  dashboard: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xl },
  main: { flex: 3, minWidth: 0 },
  side: { flex: 2, minWidth: 0, gap: Spacing.xl },
});
