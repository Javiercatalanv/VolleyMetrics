import { useState } from 'react';

import { useTranslation } from '@/i18n';
import { nextToAdd, parseNumber, wearing } from '@/lib/roster';
import { useTeamStore } from '@/store/useTeamStore';
import type { Lineup, Player, Position } from '@/types';

/** A player being added to the squad straight into the line-up. */
export interface NewPlayer {
  /** Where they go: an index of the line-up, or the Libero's spot. */
  target: number | 'libero';
  number: string;
  name: string;
  position: Position | '';
  error?: string;
  /** Opened by hand, so typing can start at once. */
  focus: boolean;
}

const blank = (target: NewPlayer['target'], focus: boolean): NewPlayer => ({
  target,
  number: '',
  name: '',
  position: target === 'libero' ? 'libero' : '',
  focus,
});

/**
 * Our six and the Libero while they are being placed. Until someone is picked,
 * the Libero follows the line-up: the roster's own, on for its middle blockers.
 */
export function useLineup({
  categoryId,
  roster,
  playerById,
  initial,
}: {
  /** The squad a player added from here joins. */
  categoryId: string | undefined;
  roster: Player[];
  playerById: Map<string, Player>;
  initial: () => { us: Lineup<string>; libero?: string | null; liberoFor?: string[] };
}) {
  const { t } = useTranslation();
  const addPlayer = useTeamStore((s) => s.addPlayer);
  const [start] = useState(initial);
  const [us, setUs] = useState(start.us);
  // Untouched (undefined), they follow the line-up; null is "no Libero".
  const [pickedLibero, setPickedLibero] = useState(start.libero);
  const [pickedLiberoFor, setPickedLiberoFor] = useState(start.liberoFor);

  // With nobody to pick from, adding players is the only way to fill the court.
  const [adding, setAdding] = useState<NewPlayer | null>(() => (roster.length === 0 ? blank(0, false) : null));

  // The Libero is never one of the six (7.3.3): anyone placed on court can't be it.
  const inLineup = us.filter((id): id is string => id !== null);
  const bench = roster.filter((p) => !inLineup.includes(p.id));
  const autoLibero = bench.find((p) => p.positions[0] === 'libero')?.id ?? null;
  const libero =
    pickedLibero === undefined
      ? autoLibero
      : pickedLibero && !inLineup.includes(pickedLibero)
        ? pickedLibero
        : null;
  const middles = inLineup.filter((id) => playerById.get(id)?.positions[0] === 'middle');
  const liberoFor = (pickedLiberoFor ?? middles).filter((id) => inLineup.includes(id));

  /** The line-up with a player in a position; if they stood elsewhere, the two swap. */
  const placed = (index: number, playerId: string | null) => {
    const next = [...us];
    const from = playerId ? next.indexOf(playerId) : -1;
    if (from >= 0) next[from] = next[index];
    next[index] = playerId;
    return next;
  };

  /** Adds the player to the squad and puts them where they were wanted. */
  const add = () => {
    if (!adding || !categoryId) return;
    const fail = (error: string) => setAdding({ ...adding, error });
    const number = parseNumber(adding.number);
    if (number === null) return fail(t('team.errorNumber'));
    // Read now, not from `roster`: an inactive player keeps their number too.
    const clash = wearing(useTeamStore.getState().players, number, [categoryId]);
    if (clash) return fail(t('team.errorNumberTaken', { number, name: clash.name }));
    if (!adding.name.trim()) return fail(t('team.errorName'));
    if (!adding.position) return fail(t('team.errorPositions'));
    const player = addPlayer({
      number,
      name: adding.name.trim(),
      positions: [adding.position],
      active: true,
      categoryIds: [categoryId],
    });
    if (adding.target === 'libero') {
      setPickedLibero(player.id);
      return setAdding(null);
    }
    const next = placed(adding.target, player.id);
    setUs(next);
    const index = nextToAdd(next, roster.filter((p) => !next.includes(p.id)).length);
    setAdding(index === null ? null : blank(index, true));
  };

  return {
    us,
    setUs,
    placed,
    inLineup,
    bench,
    libero,
    setLibero: setPickedLibero,
    liberoFor,
    setLiberoFor: setPickedLiberoFor,
    /** The Libero is chosen but comes on for nobody. */
    liberoIdle: !!libero && inLineup.length > 0 && liberoFor.length === 0,
    adding,
    startAdding: (target: NewPlayer['target']) => setAdding(blank(target, true)),
    editAdding: (patch: Partial<Pick<NewPlayer, 'number' | 'name' | 'position'>>) =>
      setAdding((prev) => prev && { ...prev, ...patch, error: undefined }),
    cancelAdding: () => setAdding(null),
    add,
    /** Someone was typed in but not added: saving now would lose them. */
    unfinished: !!adding && !!(adding.number.trim() || adding.name.trim()),
  };
}

export type LineupState = ReturnType<typeof useLineup>;
