import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarPlus, ClipboardList, Plus, Radio } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DesktopMatches } from '@/components/desktop/matches';
import { LiveBanner } from '@/components/live-banner';
import { MatchRow } from '@/components/match-row';
import { ScreenHeader } from '@/components/screen-header';
import { ActionSheet } from '@/components/ui/action-sheet';
import { EmptyState } from '@/components/ui/feedback';
import { Fab } from '@/components/ui/fab';
import { useSingleOpenRow } from '@/components/ui/swipe-to-delete';
import { useToast } from '@/components/ui/toast';
import { MaxContentWidth, useDesktop, useDockInset, useSidePadding } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { useActiveCategory, useCategoryMatches, useTeamStore } from '@/store/useTeamStore';
import type { Match } from '@/types';

export default function MatchesScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return useDesktop() ? <DesktopMatches matchId={id} /> : <PhoneMatches />;
}

function PhoneMatches() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const side = useSidePadding();
  const { t } = useTranslation();
  const dockInset = useDockInset();

  const toast = useToast();
  const guardLive = useLiveGuard();

  const category = useActiveCategory();
  const matches = useCategoryMatches();
  const removeMatch = useTeamStore((s) => s.removeMatch);
  const restoreMatch = useTeamStore((s) => s.restoreMatch);
  const [chooserOpen, setChooserOpen] = useState(false);

  // Only one card sits swiped open at a time.
  const { onSwipeOpen, forget: forgetOpenRow } = useSingleOpenRow();

  // Swiping and then tapping Delete is already deliberate, so no confirm dialog —
  // the Undo in the toast is the safety net instead.
  const deleteMatch = (match: Match) => {
    forgetOpenRow();
    removeMatch(match.id);
    toast({
      message: t('matches.deleted'),
      actionLabel: t('common.undo'),
      onAction: () => restoreMatch(match),
    });
  };

  // Two ways to add a match now, so the + asks which one.
  const addOptions = [
    {
      key: 'live',
      label: t('live.new'),
      icon: Radio,
      onPress: () => guardLive(() => router.push('/match/live-setup')),
    },
    {
      key: 'finished',
      label: t('live.finished'),
      icon: CalendarPlus,
      onPress: () => router.push('/match/edit'),
    },
  ];

  const subtitle = [
    category?.name,
    matches.length > 0 ? t('stats.matchesCounted', { count: matches.length }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={matches}
        keyExtractor={(match) => match.id}
        // Virtualised so a long season stays smooth to scroll.
        initialNumToRender={10}
        windowSize={8}
        removeClippedSubviews
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.sm,
            paddingHorizontal: side,
            // Clears the dock plus the floating action button above it.
            paddingBottom: dockInset + 64,
          },
        ]}
        ListHeaderComponent={
          <>
            <ScreenHeader title={t('matches.title')} subtitle={subtitle} />
            <LiveBanner />
          </>
        }
        ListEmptyComponent={
          <EmptyState
            icon={ClipboardList}
            title={t('matches.empty')}
            body={t('matches.emptyBody')}
            actionLabel={t('matches.new')}
            actionIcon={Plus}
            onAction={() => setChooserOpen(true)}
          />
        }
        renderItem={({ item }) => (
          <MatchRow
            match={item}
            onPress={() => router.push(`/match/${item.id}`)}
            onDelete={() => deleteMatch(item)}
            onSwipeOpen={onSwipeOpen}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        showsVerticalScrollIndicator={false}
      />

      {matches.length > 0 ? (
        <Fab icon={Plus} label={t('matches.new')} onPress={() => setChooserOpen(true)} />
      ) : null}

      <ActionSheet
        visible={chooserOpen}
        title={t('live.howToAdd')}
        options={addOptions}
        onClose={() => setChooserOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
