import { useRouter } from 'expo-router';
import { Plus, UserPlus, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlayerTable } from '@/components/desktop/player-table';
import { SearchBox } from '@/components/desktop/search-box';
import { PlayerRow } from '@/components/player-row';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Text } from '@/components/ui/text';
import { Fab } from '@/components/ui/fab';
import { Screen } from '@/components/ui/screen';
import { useSingleOpenRow } from '@/components/ui/swipe-to-delete';
import { useToast } from '@/components/ui/toast';
import { MaxContentWidth, useDesktop, useDockInset, useSidePadding } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatEfficiency } from '@/lib/format';
import { aggregateByPlayer, hittingPct, type PlayerAggregate } from '@/lib/stats';
import {
  snapshotPlayer,
  useActiveCategory,
  useCategoryMatches,
  useCategoryPlayers,
  useTeamStore,
} from '@/store/useTeamStore';
import type { Player } from '@/types';

export default function TeamScreen() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const side = useSidePadding();
  const { t } = useTranslation();
  const dockInset = useDockInset();
  const desktop = useDesktop();
  const toast = useToast();

  const category = useActiveCategory();
  const players = useCategoryPlayers();
  // Appearances count this category's matches.
  const matches = useCategoryMatches();
  const removePlayer = useTeamStore((s) => s.removePlayer);
  const restorePlayer = useTeamStore((s) => s.restorePlayer);

  // Only one card sits swiped open at a time.
  const { onSwipeOpen, forget: forgetOpenRow } = useSingleOpenRow();

  // Swiping and then tapping Delete is already deliberate, so no confirm dialog —
  // the Undo in the toast is the safety net instead.
  const deletePlayer = (player: Player) => {
    const snapshot = snapshotPlayer(player.id);

    forgetOpenRow();
    removePlayer(player.id);
    toast({
      message: t('team.deleted'),
      actionLabel: t('common.undo'),
      onAction: () => restorePlayer(player, snapshot),
    });
  };

  /** How many matches each player actually appears in, shown under their name. */
  const appearances = useMemo(() => {
    const counts = new Map<string, number>();
    for (const match of matches) {
      for (const stat of match.stats) {
        counts.set(stat.playerId, (counts.get(stat.playerId) ?? 0) + 1);
      }
    }
    return counts;
  }, [matches]);

  const activeCount = players.filter((p) => p.active).length;

  // Search only changes what is listed, never the roster itself.
  const [query, setQuery] = useState('');

  const aggregates = useMemo(() => {
    const byPlayer = new Map<string, PlayerAggregate>();
    for (const a of aggregateByPlayer(matches, players)) byPlayer.set(a.player.id, a);
    return byPlayer;
  }, [matches, players]);

  // The store already lists the roster by jersey number.
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (needle === '') return players;
    return players.filter(
      (p) =>
        p.name.toLocaleLowerCase().includes(needle) ||
        String(p.number).startsWith(needle.replace(/^#/, '')),
    );
  }, [players, query]);

  /** "6 matches played · 41 pts · hit .287": what a coach scans a roster for. */
  const statLine = (player: Player) => {
    const a = aggregates.get(player.id);
    const played = appearances.get(player.id) ?? 0;
    const hitting = a ? hittingPct(a.totals) : null;
    return [
      t('team.matchesPlayed', { count: played }),
      played > 0 ? t('team.pointsShort', { count: a?.points ?? 0 }) : null,
      hitting !== null ? t('team.hittingShort', { value: formatEfficiency(hitting) }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const subtitle = [
    category?.name,
    players.length > 0 ? t('team.countActive', { count: activeCount }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (desktop) {
    return (
      <Screen edges={{ top: true, bottom: false }} wide>
        <ScreenHeader
          title={t('team.title')}
          subtitle={subtitle}
          action={
            <Button label={t('team.new')} icon={UserPlus} onPress={() => router.push('/player/edit')} />
          }
        />
        {players.length === 0 ? (
          <EmptyState icon={Users} title={t('team.empty')} body={t('team.emptyBody')} />
        ) : (
          <>
            <View style={styles.toolbar}>
              <SearchBox value={query} onChange={setQuery} placeholder={t('team.searchPlaceholder')} />
            </View>
            <PlayerTable
              players={visible}
              aggregates={aggregates}
              onDelete={deletePlayer}
              empty={
                <Text variant="body" color="textMuted">
                  {t('team.noResults')}
                </Text>
              }
            />
          </>
        )}
      </Screen>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={visible}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(player) => player.id}
        initialNumToRender={12}
        windowSize={8}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.sm, paddingBottom: dockInset + 64, paddingHorizontal: side },
        ]}
        ListHeaderComponent={
          <>
            <ScreenHeader title={t('team.title')} subtitle={subtitle} />
            {players.length > 0 ? (
              <View style={styles.controls}>
                <TextField
                  label={t('team.search')}
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('team.searchPlaceholder')}
                  autoCorrect={false}
                  returnKeyType="search"
                  clearButtonMode="while-editing"
                />
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          players.length > 0 ? (
            <Text variant="body" color="textMuted" style={styles.noResults}>
              {t('team.noResults')}
            </Text>
          ) : (
            <EmptyState
              icon={Users}
              title={t('team.empty')}
              body={t('team.emptyBody')}
              actionLabel={t('team.new')}
              actionIcon={UserPlus}
              onAction={() => router.push('/player/edit')}
            />
          )
        }
        renderItem={({ item }) => (
          <PlayerRow
            player={item}
            subtitle={statLine(item)}
            onPress={() => router.push(`/player/${item.id}`)}
            onDelete={() => deletePlayer(item)}
            onSwipeOpen={onSwipeOpen}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
        showsVerticalScrollIndicator={false}
      />

      {players.length > 0 ? (
        <Fab icon={Plus} label={t('team.new')} onPress={() => router.push('/player/edit')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  controls: { gap: Spacing.md, marginBottom: Spacing.lg },
  toolbar: { flexDirection: 'row', marginBottom: Spacing.md },
  noResults: { paddingVertical: Spacing.lg },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
