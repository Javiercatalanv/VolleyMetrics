import type { Rally, SequencedAction } from '@/lib/rallies';
import type { Side } from '@/lib/rotation';
import { EVALUATIONS, type Evaluation } from '@/types';

/**
 * Statistics by skill, read from rallies (`ralliesOf`) — the Data Volley
 * figures. Pure: no screens, no storage. A match's rallies, a set's, or a
 * season's put together all read the same way.
 */

/** What reception grades are worth, for the average: # 4, + 3, ! 2, − 1, / 0.5, = 0. */
export const RECEPTION_SCORE: Record<Evaluation, number> = {
  '#': 4,
  '+': 3,
  '!': 2,
  '-': 1,
  '/': 0.5,
  '=': 0,
};

export interface RallyFilter {
  setIndex?: number;
  /** Our rotation: the setter's position, 1–6 (see `Rally.usSetterPosition`). */
  rotation?: number;
}

export const filterRallies = (rallies: Rally[], { setIndex, rotation }: RallyFilter) =>
  rallies.filter(
    (r) =>
      (setIndex === undefined || r.setIndex === setIndex) &&
      (rotation === undefined || r.usSetterPosition === rotation),
  );

/** How many touches got each code. */
export type Distribution = Record<Evaluation, number>;

const emptyDistribution = (): Distribution =>
  Object.fromEntries(EVALUATIONS.map((code) => [code, 0])) as Distribution;

/** Who made a touch: our player's id, or their jersey number. */
const whoOf = (action: SequencedAction) => (action.team === 'us' ? action.playerId : action.number);

const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : null);

// --- Serve -----------------------------------------------------------------

export interface ServeStats {
  /** Serves made: every rally served, graded or not. */
  total: number;
  /** Of those, the ones with a grade. */
  graded: number;
  aces: number;
  errors: number;
  /** (aces − errors) / serves. */
  efficiency: number | null;
  /** Graded serves by code. */
  distribution: Distribution;
  /** Rallies won while serving. */
  breakpoints: number;
  /** Serves for each breakpoint won. */
  perBreakpoint: number | null;
}

/**
 * One team's serving, or one server's (`who`: our player's id, their jersey
 * number). A card's point had no serve, and doesn't count.
 */
export const serveStats = (rallies: Rally[], team: Side = 'us', who?: string): ServeStats => {
  const distribution = emptyDistribution();
  let total = 0;
  let graded = 0;
  let breakpoints = 0;
  for (const rally of rallies) {
    if (rally.penalty) continue;
    const serve = rally.actions.find((a) => a.skill === 'S' && a.team === team);
    // The first rally of a set without positions has no known server — unless its serve says.
    if ((rally.serving ?? serve?.team) !== team) continue;
    // Who the serve names, else whoever stood in position 1.
    if (who !== undefined && ((serve && whoOf(serve)) ?? rally.server) !== who) continue;
    total += 1;
    if (rally.winner === team) breakpoints += 1;
    if (!serve) continue;
    graded += 1;
    distribution[serve.evaluation] += 1;
  }
  const aces = distribution['#'];
  const errors = distribution['='];
  return {
    total,
    graded,
    aces,
    errors,
    efficiency: ratio(aces - errors, total),
    distribution,
    breakpoints,
    perBreakpoint: ratio(total, breakpoints),
  };
};

// --- Reception -------------------------------------------------------------

export interface ReceptionStats {
  /** Receptions graded, errors (their aces) included. */
  total: number;
  errors: number;
  distribution: Distribution;
  /** Perfect or positive (# +) over all. */
  positivePct: number | null;
  /** Perfect (#) over all. */
  perfectPct: number | null;
  /** The average grade, on `RECEPTION_SCORE`. */
  average: number | null;
  /** Of the rallies with these receptions, the ones the receiving team won. */
  sideouts: number;
  /** Receptions for each sideout point won. */
  perSideout: number | null;
}

/**
 * One team's receiving, or one receiver's. Only receptions that were graded
 * count — the sideouts too are those of the rallies they were graded in, so
 * the figures stay in step however many the scorer graded.
 */
export const receptionStats = (rallies: Rally[], team: Side = 'us', who?: string): ReceptionStats => {
  const distribution = emptyDistribution();
  let total = 0;
  let score = 0;
  let sideouts = 0;
  for (const rally of rallies) {
    if (rally.penalty) continue;
    const reception = rally.actions.find((a) => a.skill === 'R' && a.team === team);
    if (!reception || (who !== undefined && whoOf(reception) !== who)) continue;
    total += 1;
    distribution[reception.evaluation] += 1;
    score += RECEPTION_SCORE[reception.evaluation];
    if (rally.winner === team) sideouts += 1;
  }
  return {
    total,
    errors: distribution['='],
    distribution,
    positivePct: ratio(distribution['#'] + distribution['+'], total),
    perfectPct: ratio(distribution['#'], total),
    average: ratio(score, total),
    sideouts,
    perSideout: ratio(total, sideouts),
  };
};

/** Our players who served or received in these rallies, by id. */
export const serversAndReceivers = (rallies: Rally[]): Set<string> => {
  const ids = new Set<string>();
  for (const rally of rallies) {
    if (rally.serving === 'us' && rally.server && !rally.penalty) ids.add(rally.server);
    for (const action of rally.actions) {
      if (action.team === 'us' && action.playerId && (action.skill === 'S' || action.skill === 'R')) {
        ids.add(action.playerId);
      }
    }
  }
  return ids;
};
