import { useState } from 'react';

import type { Lineup, Player } from '@/types';

/**
 * Our six and the Libero while they are being placed. Until someone is picked,
 * the Libero follows the line-up: the roster's own, on for its middle blockers.
 */
export function useLineup({
  roster,
  playerById,
  initial,
}: {
  roster: Player[];
  playerById: Map<string, Player>;
  initial: () => { us: Lineup<string>; libero?: string | null; liberoFor?: string[] };
}) {
  const [start] = useState(initial);
  const [us, setUs] = useState(start.us);
  // Untouched (undefined), they follow the line-up; null is "no Libero".
  const [pickedLibero, setPickedLibero] = useState(start.libero);
  const [pickedLiberoFor, setPickedLiberoFor] = useState(start.liberoFor);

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
  };
}

export type LineupState = ReturnType<typeof useLineup>;
