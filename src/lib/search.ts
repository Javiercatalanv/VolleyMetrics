import type { Match, Player } from '@/types';

/** Lower case, without accents, one character for each of the original's. */
const fold = (text: string) =>
  [...text].map((char) => char.normalize('NFD')[0].toLocaleLowerCase()).join('');

/** Where `query` sits in `text`, ignoring case and accents; null if it doesn't. */
export const findIn = (text: string, query: string): [number, number] | null => {
  const needle = fold(query.trim());
  if (!needle) return null;
  const at = fold(text).indexOf(needle);
  return at < 0 ? null : [at, at + needle.length];
};

export interface SearchHits {
  matches: Match[];
  players: Player[];
}

/**
 * What the desktop search box finds: matches by opponent or competition (newest
 * first, as given), and players by name or by the start of their jersey number.
 */
export const searchClub = (
  { matches, players }: { matches: Match[]; players: Player[] },
  query: string,
  limit = 5,
): SearchHits => {
  const needle = query.trim();
  if (!needle) return { matches: [], players: [] };
  const number = needle.replace(/^#/, '');
  return {
    matches: matches
      .filter((m) => findIn(m.opponent, needle) || (m.competition && findIn(m.competition, needle)))
      .slice(0, limit),
    players: players
      .filter((p) => findIn(p.name, needle) || (/^\d+$/.test(number) && String(p.number).startsWith(number)))
      .slice(0, limit),
  };
};
