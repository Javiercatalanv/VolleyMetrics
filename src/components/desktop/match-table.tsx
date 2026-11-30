import { useRouter } from 'expo-router';
import { CalendarPlus, Radio, Trash2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useTranslation } from '@/i18n';
import { formatSets } from '@/lib/format';
import { matchResult, setsLost, setsWon } from '@/lib/stats';
import type { Match } from '@/types';

import { Cell, DataTable, type Column } from './data-table';

/** The two ways to add a match, side by side in a page header. */
export function NewMatchButtons() {
  const router = useRouter();
  const { t } = useTranslation();
  const guardLive = useLiveGuard();
  return (
    <View style={styles.buttons}>
      <Button
        label={t('live.finished')}
        icon={CalendarPlus}
        variant="secondary"
        onPress={() => router.push('/match/edit')}
      />
      <Button
        label={t('live.new')}
        icon={Radio}
        onPress={() => guardLive(() => router.push('/match/live-setup'))}
      />
    </View>
  );
}

const pointsOf = (match: Match) =>
  match.sets.reduce((sum, set) => ({ us: sum.us + set.us, them: sum.them + set.them }), { us: 0, them: 0 });

/**
 * Matches as a table, newest first: date, opponent, where, the result and every
 * set's score. `compact` leaves out venue and points, for a dashboard.
 */
export function MatchTable({
  matches,
  compact,
  onDelete,
  empty,
}: {
  matches: Match[];
  compact?: boolean;
  onDelete?: (match: Match) => void;
  empty?: React.ReactNode;
}) {
  const router = useRouter();
  const { t, formatDate } = useTranslation();

  const columns: Column<Match>[] = [
    {
      key: 'date',
      label: t('matches.date'),
      width: 130,
      render: (m) => <Cell muted numeric>{formatDate(m.date)}</Cell>,
      sortValue: (m) => `${m.date} ${m.createdAt}`,
    },
    {
      key: 'opponent',
      label: t('matches.opponent'),
      flex: 2,
      render: (m) => (
        <View style={styles.opponent}>
          <Cell strong>{m.opponent}</Cell>
          {m.competition && !compact ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {m.competition}
            </Text>
          ) : null}
        </View>
      ),
      sortValue: (m) => m.opponent.toLocaleLowerCase(),
    },
    ...(compact
      ? []
      : [
          {
            key: 'venue',
            label: t('matches.venue'),
            width: 110,
            render: (m: Match) => <Cell muted>{t(`matches.venue.${m.venue}`)}</Cell>,
            sortValue: (m: Match) => m.venue,
          },
        ]),
    {
      key: 'result',
      label: t('desktop.result'),
      width: 130,
      render: (m) => {
        const result = matchResult(m);
        return <Badge label={`${t(`matches.${result}`)} ${setsWon(m)}-${setsLost(m)}`} tone={result} />;
      },
      sortValue: (m) => setsWon(m) - setsLost(m),
    },
    {
      key: 'sets',
      label: t('matches.sets'),
      flex: 2,
      render: (m) => <Cell muted numeric>{formatSets(m.sets)}</Cell>,
    },
    ...(compact
      ? []
      : [
          {
            key: 'points',
            label: t('desktop.points'),
            width: 110,
            align: 'right' as const,
            render: (m: Match) => {
              const p = pointsOf(m);
              return <Cell numeric>{`${p.us}–${p.them}`}</Cell>;
            },
            sortValue: (m: Match) => pointsOf(m).us - pointsOf(m).them,
          },
        ]),
  ];

  return (
    <DataTable
      columns={columns}
      rows={matches}
      keyOf={(m) => m.id}
      rowLabel={(m) =>
        `${formatDate(m.date, 'long')}, ${t('common.vs')} ${m.opponent}, ${t(`matches.${matchResult(m)}`)} ${setsWon(m)}-${setsLost(m)}`
      }
      onRowPress={(m) => router.push(`/match/${m.id}`)}
      actions={
        onDelete
          ? [{ icon: Trash2, label: t('common.delete'), tone: 'danger', onPress: onDelete }]
          : undefined
      }
      initialSort={compact ? undefined : { key: 'date', direction: 'desc' }}
      empty={empty}
    />
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  opponent: { gap: 0, minWidth: 0, alignSelf: 'stretch' },
});
