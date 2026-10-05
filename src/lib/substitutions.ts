import { anchorIndex, setPoints } from '@/lib/rotation';
import { sanctionedOff } from '@/lib/sanctions';
import type { LiveMatch, Player } from '@/types';

/**
 * Substitutions under the FIVB Official Volleyball Rules 2025-2028, Rule 15.
 * Only our team's are tracked, and only once the set's positions are known:
 * the limits depend on who started the set.
 */

/** 15.1: six substitutions per team per set. */
export const MAX_SUBSTITUTIONS = 6;

/**
 * 15.5.1 leaves the Libero out of substitutions; their replacements are a
 * separate, unlimited mechanism. A player counts as one when it's their main
 * position, or once named Libero in any set of the match — a Libero never
 * becomes a regular player in that match (casebook 5.2).
 */
export const isLibero = (player: Player, live?: LiveMatch) =>
  player.positions[0] === 'libero' || !!live?.rotations?.some((r) => r.libero === player.id);

export const substitutionsIn = (live: LiveMatch, setIndex: number) =>
  (live.substitutions ?? []).filter((s) => s.setIndex === setIndex);

/** Exceptional substitutions are recorded, but never count toward the six (15.7). */
export const regularCount = (live: LiveMatch, setIndex: number) =>
  substitutionsIn(live, setIndex).filter((s) => !s.exceptional).length;

/** Anyone taken off through an exceptional substitution may not re-enter the match (15.7). */
export const barredFromMatch = (live: LiveMatch) =>
  new Set((live.substitutions ?? []).filter((s) => s.exceptional).map((s) => s.out));

export interface Pairing {
  /** A starter went off for a substitute; a substitute came on for a starter. */
  role: 'starter' | 'substitute';
  partner: string;
  /** The pair has played out: the starter came back for the substitute. */
  done: boolean;
  /** Points into the set when this player last went on or off. */
  movedAt: number;
}

/**
 * Who is tied to whom this set (15.6): a starter who goes off can come back
 * once, only for the player who replaced them, and that substitute can go off
 * only for them. Anyone on court who isn't paired counts as a starter.
 */
export const pairings = (live: LiveMatch, setIndex: number) => {
  const points = setPoints(live, setIndex);
  const pairs = new Map<string, Pairing>();
  for (const sub of substitutionsIn(live, setIndex)) {
    if (sub.exceptional) continue;
    const at = anchorIndex(points, sub.afterPointId, sub.afterCount);
    const out = pairs.get(sub.out);
    const into = pairs.get(sub.in);
    if (!out && !into) {
      pairs.set(sub.out, { role: 'starter', partner: sub.in, done: false, movedAt: at });
      pairs.set(sub.in, { role: 'substitute', partner: sub.out, done: false, movedAt: at });
    } else if (out?.role === 'substitute' && out.partner === sub.in && into) {
      Object.assign(out, { done: true, movedAt: at });
      Object.assign(into, { done: true, movedAt: at });
    }
    // Anything else broke the rules when it was made; it pairs nobody.
  }
  return pairs;
};

export type SubstitutionBlock =
  /** All six of the set are used. */
  | 'limit'
  /** The starter going off already went off and came back. */
  | 'cameBack'
  /** The player going off already came on and went off once. */
  | 'alreadyPlayed'
  /** The player going off moved in this same interruption (15.2.3). */
  | 'needsRally'
  /** A substitute goes off only for the starter they replaced. `playerId`: that starter. */
  | 'onlyPartner'
  /** A starter who went off comes back only for their own substitute. `playerId`: that substitute. */
  | 'starterOff'
  /** A substitute who already came on and went off. */
  | 'playedOut'
  | 'libero'
  | 'barred'
  /** Expelled from this set, or disqualified from the match. */
  | 'sanctioned';

export type Verdict =
  | { ok: true; exceptional: boolean }
  | { ok: false; reason: SubstitutionBlock; playerId?: string };

export interface SubstitutionOptions {
  /** Why no regular substitution is possible for this player, whoever comes on. */
  blocked?: { reason: SubstitutionBlock; playerId?: string };
  /** Only an exceptional substitution is possible: injured, and no legal option. */
  exceptional: boolean;
  /** One per bench player, in the order given. */
  candidates: { player: Player; verdict: Verdict }[];
}

/**
 * Who may come on for `outId` in the current set, and if not, why. With
 * `injury` — the player can't continue: hurt, or expelled or disqualified —
 * no completed rally is needed (15.2.3), and when no legal substitution is
 * left, anyone off court may come on exceptionally (15.7, 15.8) — except a
 * Libero, or someone barred or sent off.
 */
export const substitutionOptions = (
  live: LiveMatch,
  outId: string,
  bench: Player[],
  injury: boolean,
): SubstitutionOptions => {
  const setIndex = live.closedSets;
  const now = setPoints(live, setIndex).length;
  const pairs = pairings(live, setIndex);
  const barred = barredFromMatch(live);
  const sentOff = sanctionedOff(live, setIndex);
  const out = pairs.get(outId);

  let blocked: SubstitutionOptions['blocked'];
  if (regularCount(live, setIndex) >= MAX_SUBSTITUTIONS) blocked = { reason: 'limit' };
  else if (out?.role === 'starter') blocked = { reason: 'cameBack' };
  else if (out?.done) blocked = { reason: 'alreadyPlayed' };
  else if (out && out.movedAt === now && !injury) blocked = { reason: 'needsRally' };

  const regular = (player: Player): Verdict => {
    if (isLibero(player, live)) return { ok: false, reason: 'libero' };
    if (barred.has(player.id)) return { ok: false, reason: 'barred' };
    if (sentOff.has(player.id)) return { ok: false, reason: 'sanctioned' };
    if (blocked) return { ok: false, ...blocked };
    if (out) {
      return player.id === out.partner
        ? { ok: true, exceptional: false }
        : { ok: false, reason: 'onlyPartner', playerId: out.partner };
    }
    const theirs = pairs.get(player.id);
    if (!theirs) return { ok: true, exceptional: false };
    if (theirs.role === 'starter' && !theirs.done) {
      return { ok: false, reason: 'starterOff', playerId: theirs.partner };
    }
    return { ok: false, reason: 'playedOut' };
  };

  const candidates = bench.map((player) => ({ player, verdict: regular(player) }));
  if (injury && !candidates.some((c) => c.verdict.ok)) {
    for (const candidate of candidates) {
      const { player } = candidate;
      if (!isLibero(player, live) && !barred.has(player.id) && !sentOff.has(player.id)) {
        candidate.verdict = { ok: true, exceptional: true };
      }
    }
  }
  const exceptional = candidates.some((c) => c.verdict.ok && c.verdict.exceptional);
  return { blocked, exceptional, candidates };
};
