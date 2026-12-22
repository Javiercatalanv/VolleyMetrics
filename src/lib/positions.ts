import type { Translate } from '@/i18n';
import { POSITIONS, type Player, type Position } from '@/types';

/**
 * "Outside hitter · Opposite" — every position a player covers, main one first.
 * `short` gives the scoresheet codes instead ("OH/OPP") where space is tight.
 */
export const positionLabels = (t: Translate, positions: Position[], short = false) =>
  short
    ? positions.map((p) => t(`position.short.${p}`)).join('/')
    : positions.map((p) => t(`position.${p}`)).join(' · ');

const isPosition = (value: string): value is Position => (POSITIONS as readonly string[]).includes(value);

/**
 * Saves from before players could have several positions stored a single
 * `position`; it becomes their one (and main) position. The defensive specialist
 * is no longer a position of its own: whoever was one is a Libero.
 */
export const withPositions = (player: Player & { position?: Position }): Player => {
  const { position, ...rest } = player;
  const listed = Array.isArray(player.positions) && player.positions.length > 0;
  const saved: string[] = listed ? player.positions : [position ?? 'outside'];
  if (listed && saved.every(isPosition)) return player;
  const renamed = saved.map((p) => (p === 'defensive_specialist' ? 'libero' : p)).filter(isPosition);
  return { ...rest, positions: renamed.length > 0 ? [...new Set(renamed)] : ['outside'] };
};
