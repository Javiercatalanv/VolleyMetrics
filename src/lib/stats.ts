import {
  LOSS_CAUSES,
  STAT_KEYS,
  emptyStat,
  type LivePoint,
  type LossCause,
  type Match,
  type Player,
  type PlayerMatchStat,
  type ReceptionEvaluation,
  type StatKey,
} from '@/types';

export type StatTotals = Record<StatKey, number>;

export const zeroTotals = (): StatTotals =>
  STAT_KEYS.reduce((acc, key) => ({ ...acc, [key]: 0 }), {} as StatTotals);

export const sumStats = (lines: PlayerMatchStat[]): StatTotals =>
  lines.reduce((acc, line) => {
    for (const key of STAT_KEYS) acc[key] += line[key];
    return acc;
  }, zeroTotals());

/** Stat lines saved before a column existed get it as zero. */
export const withAllStats = (line: PlayerMatchStat): PlayerMatchStat => ({
  ...emptyStat(line.playerId),
  ...line,
});

/** Every attack that scored — hard, soft or off the block: officially all attack points. */
export const attackPoints = (s: StatTotals | PlayerMatchStat) => s.kills + s.tips + s.blockOuts;

/** A player's points: the terminal actions credited to them — attack, ace or block. */
export const points = (s: StatTotals | PlayerMatchStat) => attackPoints(s) + s.aces + s.blocks;

// --- The performance score -------------------------------------------------

/**
 * What each action is worth in a player's score: receptions by grade —
 * # +2, + +1, ! 0, − −1, / −1, and an ace against (the reception error) −1
 * too — plus one per attack point (kill or tip) and per ace.
 */
export const SCORE_VALUES = {
  receptionPerfect: 2,
  receptionPositive: 1,
  receptionOk: 0,
  receptionNegative: -1,
  receptionOver: -1,
  receptionError: -1,
  attackPoint: 1,
  ace: 1,
} as const;

export const performanceScore = (s: StatTotals | PlayerMatchStat) =>
  SCORE_VALUES.receptionPerfect * s.receptionPerfect +
  SCORE_VALUES.receptionPositive * s.receptionPositive +
  SCORE_VALUES.receptionOk * s.receptionOk +
  SCORE_VALUES.receptionNegative * s.receptionNegative +
  SCORE_VALUES.receptionOver * s.receptionOver +
  SCORE_VALUES.receptionError * s.receptionErrors +
  SCORE_VALUES.attackPoint * attackPoints(s) +
  SCORE_VALUES.ace * s.aces;

/** The stat line column each grade counts in. */
export const GRADE_STAT: Record<ReceptionEvaluation, StatKey> = {
  '#': 'receptionPerfect',
  '+': 'receptionPositive',
  '!': 'receptionOk',
  '-': 'receptionNegative',
  '/': 'receptionOver',
};

/**
 * Whether a point's graded reception counts on its own. An ace names its
 * receiver as the cause of their point, and that is already the reception's
 * error: the same reception is never counted twice.
 */
export const countsAsGraded = (point: LivePoint) =>
  !!point.reception?.evaluation &&
  !!point.reception.playerId &&
  !(point.team === 'them' && point.cause === 'theirAce' && point.playerId);

/** Every graded reception, errors (aces against) included. */
export const gradedReceptions = (s: StatTotals | PlayerMatchStat) =>
  s.receptionPerfect +
  s.receptionPositive +
  s.receptionOk +
  s.receptionNegative +
  s.receptionOver +
  s.receptionErrors;

/**
 * Share of receptions graded positiva or doble positiva — the reception
 * measure coaches follow most. Null with none graded.
 */
export const positiveReceptionPct = (s: StatTotals | PlayerMatchStat) => {
  const graded = gradedReceptions(s);
  return graded > 0 ? (s.receptionPerfect + s.receptionPositive) / graded : null;
};

/** Every error that gave the opponent a point, whatever the skill. */
export const totalErrors = (s: StatTotals | PlayerMatchStat) =>
  s.attackErrors + s.serveErrors + s.receptionErrors + s.setErrors + s.faults;

/** Share of serves that stayed in play — not a serve error. Null with no serves counted. */
export const servePct = (s: StatTotals | PlayerMatchStat) =>
  s.serves > 0 ? (s.serves - s.serveErrors) / s.serves : null;

/** Share of serves that were aces. Null with no serves counted. */
export const aceRate = (s: StatTotals | PlayerMatchStat) => (s.serves > 0 ? s.aces / s.serves : null);

/** Hitting efficiency. Returns null when there is nothing to divide by. */
export const hittingPct = (s: StatTotals | PlayerMatchStat) =>
  s.attackAttempts > 0 ? (attackPoints(s) - s.attackErrors) / s.attackAttempts : null;

export const receptionPct = (s: StatTotals | PlayerMatchStat) =>
  s.receptions > 0 ? (s.receptions - s.receptionErrors) / s.receptions : null;

/** True when the stat line has any recorded action at all. */
export const hasActivity = (s: PlayerMatchStat) => STAT_KEYS.some((key) => s[key] > 0);

// --- Match outcome -------------------------------------------------------

export const setsWon = (match: Match) => match.sets.filter((s) => s.us > s.them).length;
export const setsLost = (match: Match) => match.sets.filter((s) => s.them > s.us).length;

export type Result = 'win' | 'loss' | 'draw';

export const matchResult = (match: Match): Result => {
  const won = setsWon(match);
  const lost = setsLost(match);
  if (won > lost) return 'win';
  if (lost > won) return 'loss';
  return 'draw';
};

// --- One set of a match ----------------------------------------------------

/** Whether a match holds its stats set by set — true of matches scored live. */
export const hasSetStats = (match: Match) =>
  !!match.setStats && match.setStats.length === match.sets.length && match.sets.length > 1;

/**
 * A match narrowed to one of its sets: that set's score, stats, opponent
 * errors, causes of lost points and cards. It is a `Match` again, so everything
 * that reads a match — box score, point sources, lost points — works on a set
 * unchanged.
 */
export const matchForSet = (match: Match, index: number): Match => {
  const { setStats, ...rest } = match;
  const set = setStats?.[index];
  return {
    ...rest,
    sets: [match.sets[index]],
    stats: set?.stats ?? [],
    opponentErrors: set?.opponentErrors,
    pointsLost: set?.pointsLost,
    sanctions: match.sanctions?.filter((card) => card.setIndex === index),
    timeouts: match.timeouts?.filter((call) => call.setIndex === index),
  };
};

export interface TeamRecord {
  wins: number;
  losses: number;
  draws: number;
  setsWon: number;
  setsLost: number;
  played: number;
  /** Share of matches won, 0-1. Null when nothing has been played. */
  winRate: number | null;
}

export const teamRecord = (matches: Match[]): TeamRecord => {
  const record: TeamRecord = {
    wins: 0,
    losses: 0,
    draws: 0,
    setsWon: 0,
    setsLost: 0,
    played: matches.length,
    winRate: null,
  };

  for (const match of matches) {
    const result = matchResult(match);
    if (result === 'win') record.wins += 1;
    else if (result === 'loss') record.losses += 1;
    else record.draws += 1;
    record.setsWon += setsWon(match);
    record.setsLost += setsLost(match);
  }

  if (record.played > 0) record.winRate = record.wins / record.played;
  return record;
};

// --- Aggregation ---------------------------------------------------------

export interface PlayerAggregate {
  player: Player;
  totals: StatTotals;
  matchesPlayed: number;
  points: number;
}

/** Rolls every match stat line up per player. Players with no lines still appear. */
export const aggregateByPlayer = (matches: Match[], players: Player[]): PlayerAggregate[] => {
  const lines = new Map<string, PlayerMatchStat[]>();

  // A saved stat line means the player was in the line-up, even an all-zero one.
  for (const match of matches) {
    for (const stat of match.stats) {
      const existing = lines.get(stat.playerId);
      if (existing) existing.push(stat);
      else lines.set(stat.playerId, [stat]);
    }
  }

  return players.map((player) => {
    const own = lines.get(player.id) ?? [];
    const totals = sumStats(own);
    return { player, totals, matchesPlayed: own.length, points: points(totals) };
  });
};

export interface GameLogEntry {
  match: Match;
  stat: PlayerMatchStat;
}

/**
 * Every match a player has a stat line in, oldest first — the order a trend
 * reads in. Matches on the same date keep the order they were saved in.
 */
export const gameLog = (matches: Match[], playerId: string): GameLogEntry[] =>
  matches
    .flatMap((match) => {
      const stat = match.stats.find((s) => s.playerId === playerId);
      return stat ? [{ match, stat: withAllStats(stat) }] : [];
    })
    .sort((a, b) => a.match.date.localeCompare(b.match.date));

/** A player's season: their stat lines summed, and how many matches they played. */
export const seasonOf = (log: GameLogEntry[]) => ({
  totals: sumStats(log.map((entry) => entry.stat)),
  matchesPlayed: log.length,
});

// --- Form and head-to-head ---------------------------------------------------

/** Most recent first, the order a history reads in. Ties keep the order saved. */
const newestFirst = (matches: Match[]) =>
  [...matches].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

export interface Form {
  /** The last results, newest first. */
  results: Result[];
  /** How many of the latest matches in a row ended the same way; 0 with no matches. */
  streak: { result: Result; length: number } | null;
}

export const FORM_LENGTH = 5;

/** How many latest matches the Home screen lists. */
export const RECENT_MATCHES = 3;

export const teamForm = (matches: Match[], length = FORM_LENGTH): Form => {
  const all = newestFirst(matches).map(matchResult);
  if (all.length === 0) return { results: [], streak: null };
  let run = 0;
  while (run < all.length && all[run] === all[0]) run += 1;
  return { results: all.slice(0, length), streak: { result: all[0], length: run } };
};

export interface OpponentRecord {
  /** The name as it was last written. */
  opponent: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  setsWon: number;
  setsLost: number;
  pointsFor: number;
  pointsAgainst: number;
  lastDate: string;
}

const opponentKey = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, ' ');

/** Our record against each opponent; "Rival " and "rival" are the same team. Most played first. */
export const headToHead = (matches: Match[]): OpponentRecord[] => {
  const byOpponent = new Map<string, OpponentRecord>();
  // Oldest first, so the name kept is the latest spelling.
  for (const match of newestFirst(matches).reverse()) {
    const key = opponentKey(match.opponent);
    const record = byOpponent.get(key) ?? {
      opponent: match.opponent.trim(),
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      setsWon: 0,
      setsLost: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      lastDate: match.date,
    };
    const result = matchResult(match);
    record.opponent = match.opponent.trim();
    record.played += 1;
    if (result === 'win') record.wins += 1;
    else if (result === 'loss') record.losses += 1;
    else record.draws += 1;
    record.setsWon += setsWon(match);
    record.setsLost += setsLost(match);
    for (const set of match.sets) {
      record.pointsFor += set.us;
      record.pointsAgainst += set.them;
    }
    record.lastDate = match.date;
    byOpponent.set(key, record);
  }
  return [...byOpponent.values()].sort(
    (a, b) => b.played - a.played || b.lastDate.localeCompare(a.lastDate),
  );
};

/** What the Stats trend chart can follow, match by match. */
export const TREND_METRICS = ['points', 'hittingPct', 'receptionPct', 'servePct', 'errors'] as const;
export type TrendMetric = (typeof TREND_METRICS)[number];

/**
 * One match's figure for a trend. Percentages come back on a 0-100 scale for the
 * chart axis; null when the match has nothing to divide by, so it is skipped
 * rather than drawn as zero.
 */
export const trendValue = (lines: PlayerMatchStat[], metric: TrendMetric): number | null => {
  const totals = sumStats(lines.map(withAllStats));
  switch (metric) {
    case 'points':
      return points(totals);
    case 'errors':
      return totalErrors(totals);
    default: {
      const share =
        metric === 'hittingPct'
          ? hittingPct(totals)
          : metric === 'receptionPct'
            ? receptionPct(totals)
            : servePct(totals);
      return share === null ? null : Math.round(share * 100);
    }
  }
};

export const teamTotals = (matches: Match[]): StatTotals =>
  sumStats(matches.flatMap((m) => m.stats));

/** Where a team's points came from, in the four categories of official FIVB statistics. */
export interface PointSources {
  attack: number;
  block: number;
  serve: number;
  opponentErrors: number;
}

export const pointSources = (matches: Match[]): PointSources => {
  const totals = teamTotals(matches);
  return {
    attack: attackPoints(totals),
    block: totals.blocks,
    serve: totals.aces,
    opponentErrors: matches.reduce((sum, m) => sum + (m.opponentErrors ?? 0), 0),
  };
};

export const totalSources = (s: PointSources) => s.attack + s.block + s.serve + s.opponentErrors;

// --- The opponent's points -----------------------------------------------

/** Their own scoring actions; every other cause is an error of ours. */
export const THEIR_PLAY: LossCause[] = ['theirAttack', 'theirBlockOut', 'theirBlock', 'theirAce'];
export const OUR_ERRORS: LossCause[] = LOSS_CAUSES.filter((c) => !THEIR_PLAY.includes(c));

/**
 * The player stats a lost point adds to when one of ours is named, as the
 * FIVB statistics system counts it: being blocked is an attack fault, an ace
 * a reception fault, and a fault is also an attempt. Their clean attack and
 * a rotation fault belong to no player of ours.
 */
export const LOSS_STATS: Partial<Record<LossCause, StatKey[]>> = {
  theirBlock: ['attackErrors', 'attackAttempts'],
  theirAce: ['receptionErrors', 'receptions'],
  serveError: ['serveErrors'],
  attackError: ['attackErrors', 'attackAttempts'],
  setError: ['setErrors'],
  netTouch: ['faults'],
  invasion: ['faults'],
  otherError: ['faults'],
};

export const causeNamesPlayer = (cause: LossCause) => cause in LOSS_STATS;

export type LostPoints = Record<LossCause, number>;

/** How the opponent won their points across these matches, cause by cause. */
export const lostPoints = (matches: Match[]): LostPoints => {
  const totals = Object.fromEntries(LOSS_CAUSES.map((c) => [c, 0])) as LostPoints;
  for (const match of matches) {
    for (const cause of LOSS_CAUSES) totals[cause] += match.pointsLost?.[cause] ?? 0;
  }
  return totals;
};

export const sumCauses = (lost: LostPoints, causes: readonly LossCause[] = LOSS_CAUSES) =>
  causes.reduce((sum, cause) => sum + lost[cause], 0);

/** The opponent's points in a match that no recorded cause accounts for. */
export const unrecordedLost = (match: Match) =>
  Math.max(0, match.sets.reduce((sum, set) => sum + set.them, 0) - sumCauses(lostPoints([match])));

/** Points won in a match's sets that no recorded stat accounts for. */
export const unrecordedPoints = (match: Match) =>
  Math.max(0, match.sets.reduce((sum, set) => sum + set.us, 0) - totalSources(pointSources([match])));

/** Metrics the Stats tab can rank by. Percentages return null when undefined. */
export const METRICS = [
  'score',
  'points',
  'kills',
  'tips',
  'blockOuts',
  'aces',
  'blocks',
  'digs',
  'assists',
  'hittingPct',
  'receptionPct',
  'positivePct',
  'errors',
] as const;

export type Metric = (typeof METRICS)[number];

export const metricValue = (totals: StatTotals, metric: Metric): number | null => {
  switch (metric) {
    case 'score':
      return performanceScore(totals);
    case 'points':
      return points(totals);
    case 'positivePct':
      return positiveReceptionPct(totals);
    case 'errors':
      return totalErrors(totals);
    case 'hittingPct':
      return hittingPct(totals);
    case 'receptionPct':
      return receptionPct(totals);
    default:
      return totals[metric];
  }
};

export const isPercentMetric = (metric: Metric) =>
  metric === 'hittingPct' || metric === 'receptionPct' || metric === 'positivePct';

/** Lower is better for errors, so ranking flips. */
export const rankAggregates = (aggregates: PlayerAggregate[], metric: Metric): PlayerAggregate[] =>
  [...aggregates]
    .filter((a) => a.matchesPlayed > 0)
    .sort((a, b) => {
      const av = metricValue(a.totals, metric);
      const bv = metricValue(b.totals, metric);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return metric === 'errors' ? av - bv : bv - av;
    });
