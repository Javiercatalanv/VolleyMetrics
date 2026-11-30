import { serveCredits } from '@/lib/rotation';
import { GRADE_STAT, LOSS_STATS, countsAsGraded } from '@/lib/stats';
import {
  emptyStat,
  type LiveMatch,
  type LivePoint,
  type LiveSanction,
  type LiveTimeout,
  type LossCause,
  type Match,
  type PlayerMatchStat,
  type Sanction,
  type SetScore,
  type Timeout,
} from '@/types';

/** The saved form of a card, for the match history. */
const toSanction = ({ team, kind, setIndex, member, playerId, number, score }: LiveSanction): Sanction => ({
  team,
  kind,
  setIndex,
  member,
  ...(playerId ? { playerId } : {}),
  ...(number ? { number } : {}),
  score,
});

/** The saved form of a timeout, for the match history. */
const toTimeout = ({ team, setIndex, score }: LiveTimeout): Timeout => ({ team, setIndex, score });

/** FIVB 15.4.1: each team may call two timeouts per set. */
export const TIMEOUTS_PER_SET = 2;

export const timeoutsUsed = (live: LiveMatch, team: 'us' | 'them', setIndex: number) =>
  (live.timeouts ?? []).filter((t) => t.team === team && t.setIndex === setIndex).length;

/** Standard indoor volleyball: sets to 25, deciding set to 15, win by two. */
export const SET_TARGET = 25;
export const DECIDER_TARGET = 15;
export const WIN_BY = 2;

/** The last set of a best-of-N is the short one. */
export const targetFor = (setIndex: number, bestOf: number) =>
  setIndex === bestOf - 1 ? DECIDER_TARGET : SET_TARGET;

export const setsToWin = (bestOf: number) => Math.floor(bestOf / 2) + 1;

export const scoreForSet = (live: LiveMatch, setIndex: number): SetScore => {
  let us = 0;
  let them = 0;
  for (const point of live.points) {
    if (point.setIndex !== setIndex) continue;
    if (point.team === 'us') us += 1;
    else them += 1;
  }
  return { us, them };
};

/**
 * A live match belongs to the category it was started in. One started before
 * categories existed has none, so it shows everywhere rather than get lost.
 */
export const liveBelongsTo = (live: LiveMatch, categoryId: string) =>
  !live.categoryId || live.categoryId === categoryId;

/** Scores of the sets already closed, in order. */
export const closedSetScores = (live: LiveMatch): SetScore[] =>
  Array.from({ length: live.closedSets }, (_, i) => scoreForSet(live, i));

export const currentSetIndex = (live: LiveMatch) => live.closedSets;

export const currentScore = (live: LiveMatch) => scoreForSet(live, currentSetIndex(live));

export const isSetComplete = ({ us, them }: SetScore, target: number) =>
  Math.max(us, them) >= target && Math.abs(us - them) >= WIN_BY;

/** True once the current set has been won but not yet closed by the scorer. */
export const currentSetIsComplete = (live: LiveMatch) =>
  isSetComplete(currentScore(live), targetFor(currentSetIndex(live), live.bestOf));

export const setsWon = (live: LiveMatch) => {
  let us = 0;
  let them = 0;
  for (const set of closedSetScores(live)) {
    if (set.us > set.them) us += 1;
    else if (set.them > set.us) them += 1;
  }
  return { us, them };
};

export const isMatchComplete = (live: LiveMatch) => {
  const won = setsWon(live);
  const needed = setsToWin(live.bestOf);
  return won.us >= needed || won.them >= needed;
};

/**
 * Points can only be added while the current set is still being played. Once a
 * side reaches the target with a two-point lead (25-23, or 26-24 after 24-24),
 * the set is over until the scorer closes it or takes that point off with −1; once the
 * match is won, nothing more can be scored at all.
 */
export const canScore = (live: LiveMatch) => !isMatchComplete(live) && !currentSetIsComplete(live);

/** The last point one side scored in the current set — what classifying it targets. */
export const lastPointOf = (live: LiveMatch, team: 'us' | 'them') => {
  const index = currentSetIndex(live);
  for (let i = live.points.length - 1; i >= 0; i -= 1) {
    const point = live.points[i];
    if (point.setIndex === index && point.team === team) return point;
  }
  return undefined;
};

/** The last point scored by us in the current set — what attribution targets. */
export const lastUsPoint = (live: LiveMatch) => lastPointOf(live, 'us');

/**
 * Converts a live match into a regular one for the history.
 *
 * What a scorer can note in real time comes across: on our points, kills, tips,
 * block-outs, aces and blocks per player, and opponent errors for the team; on theirs, the
 * cause, and — when one of ours was named — that player's error (see
 * `LOSS_STATS`); on every rally they served, how we received it. Digs and
 * assists stay zero and can be filled in afterwards through the match editor.
 */
/**
 * The stats a run of points adds up to: what `toMatch` saves for the whole
 * match, and — on each set's points alone — for that set.
 */
const tally = (points: LivePoint[], servedBy: Map<string, string>) => {
  const byPlayer = new Map<string, PlayerMatchStat>();
  let opponentErrors = 0;
  const pointsLost: Partial<Record<LossCause, number>> = {};
  for (const point of points) {
    // Our serve, by whoever stood in position 1 as the rally began.
    const server = servedBy.get(point.id);
    if (server) {
      const stat = byPlayer.get(server) ?? emptyStat(server);
      stat.serves += 1;
      byPlayer.set(server, stat);
    }
    // Their serve, received by one of ours: graded on either side's point.
    if (countsAsGraded(point)) {
      const { evaluation, playerId } = point.reception!;
      const stat = byPlayer.get(playerId!) ?? emptyStat(playerId!);
      stat[GRADE_STAT[evaluation!]] += 1;
      stat.receptions += 1;
      byPlayer.set(playerId!, stat);
    }
    if (point.team === 'them') {
      if (!point.cause) continue;
      pointsLost[point.cause] = (pointsLost[point.cause] ?? 0) + 1;
      const keys = LOSS_STATS[point.cause];
      if (point.playerId && keys) {
        const stat = byPlayer.get(point.playerId) ?? emptyStat(point.playerId);
        for (const key of keys) stat[key] += 1;
        byPlayer.set(point.playerId, stat);
      }
      continue;
    }
    if (!point.kind) continue;
    if (point.kind === 'opponentError') {
      opponentErrors += 1;
      continue;
    }
    if (!point.playerId) continue;
    const stat = byPlayer.get(point.playerId) ?? emptyStat(point.playerId);
    if (point.kind === 'kill' || point.kind === 'tip' || point.kind === 'blockOut') {
      if (point.kind === 'kill') stat.kills += 1;
      else if (point.kind === 'tip') stat.tips += 1;
      else stat.blockOuts += 1;
      // A scoring attack is also an attack attempt; the editor can correct the rest.
      stat.attackAttempts += 1;
    } else if (point.kind === 'ace') {
      stat.aces += 1;
    } else {
      stat.blocks += 1;
    }
    byPlayer.set(point.playerId, stat);
  }
  return {
    stats: [...byPlayer.values()],
    ...(opponentErrors > 0 ? { opponentErrors } : {}),
    ...(Object.keys(pointsLost).length > 0 ? { pointsLost } : {}),
  };
};

/**
 * Converts a live match into a regular one for the history.
 *
 * What a scorer can note in real time comes across: on our points, kills, tips,
 * block-outs, aces and blocks per player, and opponent errors for the team; on theirs, the
 * cause, and — when one of ours was named — that player's error (see
 * `LOSS_STATS`); on every rally they served, how we received it. Digs and
 * assists stay zero and can be filled in afterwards through the match editor.
 *
 * The same is kept for each set on its own (`setStats`), when anything was noted.
 */
export const toMatch = (live: LiveMatch): Omit<Match, 'id' | 'createdAt' | 'categoryId'> => {
  const sets = [...closedSetScores(live)];
  const current = currentScore(live);
  if (current.us > 0 || current.them > 0) sets.push(current);

  const servedBy = serveCredits(live);
  const total = tally(live.points, servedBy);
  const recorded = total.stats.length > 0 || !!total.opponentErrors || !!total.pointsLost;
  const setStats = recorded
    ? sets.map((_, index) => tally(
        live.points.filter((p) => p.setIndex === index),
        servedBy,
      ))
    : undefined;

  return {
    opponent: live.opponent,
    date: live.date,
    venue: live.venue,
    competition: live.competition,
    sets,
    ...total,
    ...(setStats ? { setStats } : {}),
    ...(live.sanctions?.length ? { sanctions: live.sanctions.map(toSanction) } : {}),
    ...(live.timeouts?.length ? { timeouts: live.timeouts.map(toTimeout) } : {}),
  };
};
