import { RECEPTION_CODES, SERVE_CODES, receptionRally, serveRally } from '@/lib/reception';
import { playersOnCourt } from '@/lib/rotation';
import type { LiveMatch, Player, Reception, ReceptionEvaluation, ServeEvaluation } from '@/types';

/**
 * Grading from the keyboard, for scoring on a laptop: the keys # + ! - / grade
 * the rally just played — our reception when they served it, our serve when we
 * did — and a jersey number picks who received. Pressing the grade already
 * given clears it, like tapping it again.
 */
export type GradeCommand =
  | { type: 'reception'; pointId: string; reception: Reception }
  | { type: 'serve'; pointId: string; evaluation: ServeEvaluation | undefined };

/** What a grade key does right now; null if nothing is there to grade. */
export const gradeByKey = (live: LiveMatch, key: string): GradeCommand | null => {
  const received = receptionRally(live);
  if (received) {
    const code = RECEPTION_CODES.find((c) => c === key) as ReceptionEvaluation | undefined;
    // An ace naming the receiver is that reception's error already.
    if (!code || (received.cause === 'theirAce' && received.playerId)) return null;
    const current = received.reception ?? {};
    return {
      type: 'reception',
      pointId: received.id,
      reception: { ...current, evaluation: current.evaluation === code ? undefined : code },
    };
  }
  const served = serveRally(live);
  const code = SERVE_CODES.find((c) => c === key);
  if (!served || !code || served.kind === 'ace' || served.cause === 'serveError') return null;
  return { type: 'serve', pointId: served.id, evaluation: served.serve === code ? undefined : code };
};

/**
 * Names the receiver by jersey number: one of ours on court, once the
 * positions say who that is, or from `players` otherwise.
 */
export const receiverByNumber = (live: LiveMatch, number: number, players: Player[]): GradeCommand | null => {
  const received = receptionRally(live);
  if (!received || (received.cause === 'theirAce' && received.playerId)) return null;
  const court = playersOnCourt(live);
  const player = players.find((p) => p.number === number && (!court || court.includes(p.id)));
  return player
    ? { type: 'reception', pointId: received.id, reception: { ...received.reception, playerId: player.id } }
    : null;
};
