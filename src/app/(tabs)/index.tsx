import { useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategorySwitcher } from '@/components/category-switcher';
import { BarList, type BarDatum } from '@/components/charts/bar-list';
import { DesktopHome } from '@/components/desktop/home';
import { FormStrip } from '@/components/form-strip';
import { Jersey } from '@/components/jersey';
import { LiveBanner } from '@/components/live-banner';
import { MatchRow } from '@/components/match-row';
import { ScreenHeader } from '@/components/screen-header';
import { StatTile } from '@/components/stat-tile';
import { Button, IconButton } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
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
  return useDesktop() ? <DesktopHome /> : <PhoneHome />;
}

function PhoneHome() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const dockInset = useDockInset();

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
  const recent = useMemo(
    () =>
      [...matches]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, RECENT_MATCHES),
    [matches],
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
});
