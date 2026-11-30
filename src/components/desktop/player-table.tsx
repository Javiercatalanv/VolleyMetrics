import { useRouter } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';

import { Jersey } from '@/components/jersey';
import { Badge } from '@/components/ui/feedback';
import { useTranslation } from '@/i18n';
import { formatEfficiency } from '@/lib/format';
import { positionLabels } from '@/lib/positions';
import { hittingPct, receptionPct, type PlayerAggregate } from '@/lib/stats';
import type { Player } from '@/types';

import { Cell, DataTable, type Column } from './data-table';

/**
 * The roster as a table, by jersey number: who plays where, and the numbers a
 * coach compares down the page. Any column sorts with a click on its heading.
 */
export function PlayerTable({
  players,
  aggregates,
  onDelete,
  empty,
}: {
  players: Player[];
  /** Season numbers per player id; players with none show dashes. */
  aggregates: Map<string, PlayerAggregate>;
  onDelete: (player: Player) => void;
  empty?: ReactNode;
}) {
  const router = useRouter();
  const { t } = useTranslation();

  const totals = (p: Player) => aggregates.get(p.id);
  const hitting = (p: Player) => {
    const a = totals(p);
    return a && a.matchesPlayed > 0 ? hittingPct(a.totals) : null;
  };
  const reception = (p: Player) => {
    const a = totals(p);
    return a && a.matchesPlayed > 0 ? receptionPct(a.totals) : null;
  };
  // Players with no value sort below everyone, whichever way the column runs.
  const orLowest = (value: number | null) => value ?? Number.NEGATIVE_INFINITY;

  const columns: Column<Player>[] = [
    {
      key: 'number',
      label: '#',
      width: 72,
      render: (p) => <Jersey number={p.number} size={32} />,
      sortValue: (p) => p.number,
    },
    {
      key: 'name',
      label: t('desktop.player'),
      flex: 2,
      render: (p) => <Cell strong>{p.name}</Cell>,
      sortValue: (p) => p.name.toLocaleLowerCase(),
    },
    {
      key: 'positions',
      label: t('team.positions'),
      flex: 2,
      render: (p) => <Cell muted>{positionLabels(t, p.positions)}</Cell>,
      sortValue: (p) => positionLabels(t, p.positions),
    },
    {
      key: 'status',
      label: t('desktop.status'),
      width: 110,
      render: (p) =>
        p.active ? (
          <Badge label={t('desktop.active')} tone="win" />
        ) : (
          <Badge label={t('team.inactive')} tone="neutral" />
        ),
      sortValue: (p) => (p.active ? 0 : 1),
    },
    {
      key: 'played',
      label: t('desktop.played'),
      width: 70,
      align: 'right',
      render: (p) => <Cell numeric>{totals(p)?.matchesPlayed ?? 0}</Cell>,
      sortValue: (p) => totals(p)?.matchesPlayed ?? 0,
    },
    {
      key: 'points',
      label: t('stat.points'),
      width: 90,
      align: 'right',
      render: (p) => (
        <Cell numeric strong>
          {totals(p)?.points ?? 0}
        </Cell>
      ),
      sortValue: (p) => totals(p)?.points ?? 0,
    },
    {
      key: 'hitting',
      label: t('stat.hittingPct'),
      width: 120,
      align: 'right',
      render: (p) => <Cell numeric>{formatEfficiency(hitting(p))}</Cell>,
      sortValue: (p) => orLowest(hitting(p)),
    },
    {
      key: 'reception',
      label: t('stat.receptionPct'),
      width: 140,
      align: 'right',
      render: (p) => <Cell numeric>{formatEfficiency(reception(p))}</Cell>,
      sortValue: (p) => orLowest(reception(p)),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={players}
      keyOf={(p) => p.id}
      rowLabel={(p) =>
        `${t('team.number')} ${p.number}, ${p.name}, ${positionLabels(t, p.positions)}${p.active ? '' : `, ${t('team.inactive')}`}`
      }
      onRowPress={(p) => router.push(`/player/${p.id}`)}
      muted={(p) => !p.active}
      actions={[
        {
          icon: Pencil,
          label: t('common.edit'),
          onPress: (p) => router.push({ pathname: '/player/edit', params: { id: p.id } }),
        },
        { icon: Trash2, label: t('common.delete'), tone: 'danger', onPress: onDelete },
      ]}
      empty={empty}
    />
  );
}
