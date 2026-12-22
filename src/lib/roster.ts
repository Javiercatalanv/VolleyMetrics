import type { Player } from '@/types';

/** A jersey number as typed, or null when it isn't one from 0 to 99. */
export const parseNumber = (typed: string): number | null => {
  const text = typed.trim();
  return /^\d{1,2}$/.test(text) ? Number(text) : null;
};

/**
 * Who already wears a number. Numbers only need to be unique inside a squad:
 * Sub18 and Sub20 can both have a #7.
 */
export const wearing = (
  players: Player[],
  number: number,
  categoryIds: string[],
  /** The player being edited, who may keep their own. */
  exceptId?: string,
): Player | undefined =>
  players.find(
    (p) => p.number === number && p.id !== exceptId && p.categoryIds.some((id) => categoryIds.includes(id)),
  );

/**
 * The position to fill next once someone was added: only while
 * everyone on the roster already stands somewhere, so there is nobody left to pick.
 */
export const nextToAdd = (us: (string | null)[], benchCount: number): number | null => {
  const empty = us.indexOf(null);
  return benchCount === 0 && empty >= 0 ? empty : null;
};
