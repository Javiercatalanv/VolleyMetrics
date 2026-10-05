import type { Translate } from '@/i18n';
import type { Player, Position } from '@/types';

/**
 * "Outside hitter · Opposite" — every position a player covers, main one first.
 * `short` gives the scoresheet codes instead ("OH/OPP") where space is tight.
 */
export const positionLabels = (t: Translate, positions: Position[], short = false) =>
  short
    ? positions.map((p) => t(`position.short.${p}`)).join('/')
    : positions.map((p) => t(`position.${p}`)).join(' · ');

/**
 * Saves from before players could have several positions stored a single
 * `position`; it becomes their one (and main) position.
 */
export const withPositions = (player: Player & { position?: Position }): Player => {
  if (Array.isArray(player.positions) && player.positions.length > 0) return player;
  const { position, ...rest } = player;
  return { ...rest, positions: [position ?? 'outside'] };
};
