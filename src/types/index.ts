export const POSITIONS = [
  'setter',
  'outside',
  'opposite',
  'middle',
  'libero',
  'defensive_specialist',
] as const;

export type Position = (typeof POSITIONS)[number];

/**
 * A squad within the club — "Sub18", "Sub20", "Adult women"… named by the user.
 * Matches and videos belong to exactly one; players can belong to several
 * (someone who also plays up a category).
 */
export interface Category {
  id: string;
  name: string;
  createdAt: string;
}

export interface Player {
  id: string;
  /** Every category the player is on the roster of. Never empty. */
  categoryIds: string[];
  /** Jersey number. Unique within the roster. */
  number: number;
  name: string;
  /** Every position they can play; never empty. The first is their main one. */
  positions: Position[];
  /** Inactive players stay in history but drop out of new match line-ups. */
  active: boolean;
  createdAt: string;
}

/** Standard volleyball box-score line for one player in one match. */
export interface PlayerMatchStat {
  playerId: string;
  /** Attacks that scored with power: spikes. */
  kills: number;
  /** Attacks that scored softly: tips, roll shots, the setter's second-ball dump. */
  tips: number;
  /**
   * Attacks that scored off the block: hit into the blockers' hands so the ball
   * goes out — "usar el bloqueo" in FIVB's terms (English "wipe off", "block-out").
   */
  blockOuts: number;
  attackErrors: number;
  attackAttempts: number;
  /**
   * Serves made. Counted from the rotation in a match scored live (whoever stood
   * in position 1 for each rally we served), typed in by hand otherwise.
   */
  serves: number;
  aces: number;
  serveErrors: number;
  blocks: number;
  digs: number;
  assists: number;
  /** Sets that cost the point: out of reach, straight to their attacker, a double or a catch. */
  setErrors: number;
  receptions: number;
  receptionErrors: number;
  /** Receptions graded doble positiva (#): the setter at the net with every option. */
  receptionPerfect: number;
  /** Graded positiva (+): every attack still possible, but off the net or toward the antennae. */
  receptionPositive: number;
  /** Graded regular (!): around the 3 m line, only a high ball for the attackers. */
  receptionOk: number;
  /** Graded negativa (−): far from the net, very low or by the antenna. */
  receptionNegative: number;
  /** Graded (/): the ball goes straight back over, or can't be attacked at all. */
  receptionOver: number;
  /** Net touches, invasions and other errors of this player that gave the opponent a point. */
  faults: number;
}

export const STAT_KEYS = [
  'kills',
  'tips',
  'blockOuts',
  'attackErrors',
  'attackAttempts',
  'serves',
  'aces',
  'serveErrors',
  'blocks',
  'digs',
  'assists',
  'receptions',
  'receptionErrors',
  'setErrors',
  'faults',
  'receptionPerfect',
  'receptionPositive',
  'receptionNegative',
  'receptionOk',
  'receptionOver',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export interface SetScore {
  us: number;
  them: number;
}

export type Venue = 'home' | 'away' | 'neutral';

/**
 * What was recorded in one set of a match scored live: the same figures a match
 * holds for all its sets, restricted to that set.
 */
export interface SetStats {
  stats: PlayerMatchStat[];
  opponentErrors?: number;
  pointsLost?: Partial<Record<LossCause, number>>;
}

export interface Match {
  id: string;
  categoryId: string;
  opponent: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  venue: Venue;
  competition?: string;
  sets: SetScore[];
  stats: PlayerMatchStat[];
  /**
   * Points the opponent gave away — serve errors, attacks out or into the net,
   * net touches, other faults. They belong to no player. Absent means none recorded.
   */
  opponentErrors?: number;
  /** How the opponent won their points, as far as recorded. Absent means none recorded. */
  pointsLost?: Partial<Record<LossCause, number>>;
  /**
   * The stats of each set, in order, for a match scored live: `setStats[i]` goes
   * with `sets[i]`. Absent when the match was entered by hand, where only the
   * totals are known.
   */
  setStats?: SetStats[];
  /** Cards shown during the match, to either team. */
  sanctions?: Sanction[];
  /** Timeouts called during the match, to either team. */
  timeouts?: Timeout[];
  notes?: string;
  createdAt: string;
}

export const emptyStat = (playerId: string): PlayerMatchStat => ({
  playerId,
  kills: 0,
  tips: 0,
  blockOuts: 0,
  attackErrors: 0,
  attackAttempts: 0,
  serves: 0,
  aces: 0,
  serveErrors: 0,
  blocks: 0,
  digs: 0,
  assists: 0,
  receptions: 0,
  receptionErrors: 0,
  setErrors: 0,
  faults: 0,
  receptionPerfect: 0,
  receptionPositive: 0,
  receptionNegative: 0,
  receptionOk: 0,
  receptionOver: 0,
});

// --- Timeouts -------------------------------------------------------------

/** A timeout one team called, with the set's score at that moment. */
export interface Timeout {
  team: 'us' | 'them';
  setIndex: number;
  score: SetScore;
}

// --- Sanctions ------------------------------------------------------------

/**
 * A card from the 1st referee (FIVB Rules 16 and 21, Diagram 9). Misconduct
 * cards are individual; delay cards belong to the team.
 */
export type SanctionKind =
  /** Yellow: minor misconduct, stage 2. Recorded, no consequence (21.1). */
  | 'warning'
  /** Red: a point and service to the opponent (21.3.1). */
  | 'penalty'
  /** Red and yellow together: out for the rest of the set (21.3.2). */
  | 'expulsion'
  /** Red and yellow apart: out for the rest of the match (21.3.3). */
  | 'disqualification'
  /** Yellow at the wrist: the team's first delay in the match (16.2.2). */
  | 'delayWarning'
  /** Red at the wrist: any later delay — a point and service to the opponent (16.2.3). */
  | 'delayPenalty';

/** Who received it: a player, the coach, other staff, or the team (for delays). */
export type SanctionedMember = 'player' | 'coach' | 'staff' | 'team';

export interface Sanction {
  team: 'us' | 'them';
  kind: SanctionKind;
  setIndex: number;
  member: SanctionedMember;
  /** Our player who received it. */
  playerId?: string;
  /** Their player's jersey number, when known. */
  number?: string;
  /** The set's score when it was shown. */
  score: SetScore;
}

// --- Live scoring ---------------------------------------------------------

/**
 * How one of our points was won, as far as a scorer can tell in real time.
 * Every kind but `opponentError` is credited to one of our players.
 */
export type PointKind = 'kill' | 'tip' | 'blockOut' | 'ace' | 'block' | 'opponentError';

export type PlayerPointKind = Exclude<PointKind, 'opponentError'>;

/**
 * Why the opponent won a rally, following the FIVB statistics system (VIS):
 * either their own scoring action — attack, block, serve — or a fault of ours,
 * which VIS counts as our unforced error.
 */
export const LOSS_CAUSES = [
  // Their play.
  'theirAttack',
  /** Their attack sent out off our block ("usa"): their point, their attack. */
  'theirBlockOut',
  /** Our attack was blocked: VIS counts it as our attacker's fault. */
  'theirBlock',
  /** Their serve scored: VIS counts it as our receiver's fault. */
  'theirAce',
  // Our errors.
  'serveError',
  'attackError',
  'setError',
  'netTouch',
  'invasion',
  'rotationFault',
  /** A penalty or delay penalty against us: a point and service to them. */
  'sanction',
  'otherError',
] as const;

export type LossCause = (typeof LOSS_CAUSES)[number];

/**
 * One rally, recorded the way the scorer lives it: who won the point and, as
 * far as noted, how. Its number, server, score and rotation are never stored —
 * `ralliesOf` replays them, so a corrected point corrects everything after it.
 */
export interface LivePoint {
  id: string;
  /** Who won the rally. */
  team: 'us' | 'them';
  /** Which set the point belongs to; sets are never renumbered. */
  setIndex: number;
  /** When the point was recorded (ISO). Absent on points recorded before it was kept. */
  at?: string;
  /** On our point, who scored it; on theirs, which of our players made the error. */
  playerId?: string;
  /** How we won it. Only on our points. */
  kind?: PointKind;
  /** Why they won it. Only on their points. */
  cause?: LossCause;
  /** How we received their serve in this rally, when they served it. */
  reception?: Reception;
  /** How our serve went in this rally, when we served it. */
  serve?: ServeEvaluation;
  /**
   * The rally touch by touch, in order, when it was recorded that way. When
   * present it is the whole record of the rally's touches; when absent they are
   * read from `kind`, `cause` and `reception` (see `rallyActions`).
   */
  actions?: Action[];
}

// --- Actions (touches) ----------------------------------------------------

/**
 * How a touch is graded: one scale for every skill, as Data Volley codes it.
 * What each code means depends on the skill — see `EVALUATION_MEANING`.
 */
export const EVALUATIONS = ['#', '+', '!', '-', '/', '='] as const;
export type Evaluation = (typeof EVALUATIONS)[number];

/** Serve, reception, set (E), attack, block, dig (D), freeball. */
export const SKILLS = ['S', 'R', 'E', 'A', 'B', 'D', 'F'] as const;
export type Skill = (typeof SKILLS)[number];

/**
 * How a skill was executed. Serves: Q jump spin, M jump float, H standing
 * float, T jump with a float toss. Sets and attacks (tempo): Q quick, H high,
 * M medium, T tense, U super, N slow, O other.
 */
export type SkillType = 'Q' | 'M' | 'H' | 'T' | 'U' | 'N' | 'O';

/** How an attack was hit: H hard, P soft (placed), T tip. */
export type HitType = 'H' | 'P' | 'T';

/** Court zones 1–9 (1–6 the standard positions; 7, 8, 9 the seams between them). */
export type Zone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
/** Each zone split in four. */
export type Subzone = 'A' | 'B' | 'C' | 'D';

/**
 * One touch of the ball. Basic fills who, what and how good; Pro adds where
 * and how. A Basic action is a Pro action with fewer fields: the same match
 * reads the same in either.
 */
export interface Action {
  id: string;
  team: 'us' | 'them';
  /** Our player who touched it. */
  playerId?: string;
  /** Their player's jersey number, when known. */
  number?: string;
  skill: Skill;
  evaluation: Evaluation;
  /** When it was recorded (ISO). */
  at?: string;
  skillType?: SkillType;
  /** Attack combination code, e.g. `X5`, `V5`, `XP`. */
  attackCombo?: string;
  /** The setter's call, e.g. `K1`, `K7`, `KE`. */
  setterCall?: string;
  /** On a set: who it went to — our player's id, or their jersey number. */
  target?: string;
  startZone?: Zone;
  endZone?: Zone;
  startSubzone?: Subzone;
  endSubzone?: Subzone;
  /** Exact spots clicked on the court, 0–1 across and along it. */
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  /** 0 no block, 1–3 single to triple, 4 a block with a hole in it. */
  blockers?: 0 | 1 | 2 | 3 | 4;
  hitType?: HitType;
  /** Free field, up to five characters. */
  custom?: string;
  /** Filled in by the app from another action, not entered by the scorer. */
  inferred?: boolean;
}

/**
 * How a reception is graded, on Data Volley's scale: # perfect, + positive,
 * ! regular, − negative, / over or unattackable. The sixth code, = (error),
 * is their ace, noted as the cause of their point.
 */
export type ReceptionEvaluation = Exclude<Evaluation, '='>;

export interface Reception {
  evaluation?: ReceptionEvaluation;
  /** Who received it. */
  playerId?: string;
}

/**
 * How our serve went, short of an ace (#) or an error (=), which the point
 * already says: + they received badly, ! regular, − they received well,
 * / they could only send it back.
 */
export type ServeEvaluation = '+' | '!' | '-' | '/';

export type BestOf = 3 | 5;

/**
 * Everything that happened in a match, rally by rally: what a live match is
 * built from, and what a finished one keeps of it (in its own storage key, see
 * `src/store/rally-logs.ts`). Event-sourced: score, server and rotation are
 * replayed from it, never stored.
 */
export interface RallyLog {
  bestOf: BestOf;
  points: LivePoint[];
  /** How many sets have been closed. The current set index equals this. */
  closedSets: number;
  /** Starting positions per set, when the scorer entered them. Optional. */
  rotations?: RotationBase[];
  /** Our substitutions, oldest first. They need the set's positions to be entered. */
  substitutions?: LiveSubstitution[];
  /** Cards shown so far, oldest first. */
  sanctions?: LiveSanction[];
  /** Timeouts called so far, oldest first. */
  timeouts?: LiveTimeout[];
}

/**
 * A match being scored right now. Event-sourced: the score is derived from
 * `points`, never stored, so undo is exact and a mis-tap costs one tap to fix.
 */
export interface LiveMatch extends RallyLog {
  id: string;
  /** Absent only on a match started before categories existed. */
  categoryId?: string;
  opponent: string;
  date: string;
  venue: Venue;
  competition?: string;
  startedAt: string;
  /** Sets whose "set up the rotation?" prompt was dismissed. */
  rotationSkipped?: number[];
}

export interface LiveTimeout extends Timeout {
  id: string;
}

export interface LiveSanction extends Sanction {
  id: string;
  /** The last point before it; null if shown before the set's first point. */
  afterPointId: string | null;
  afterCount: number;
  /** The point a penalty gave the opponent: taking the card back takes the point too. */
  pointId?: string;
}

/**
 * One of our players going off and another coming on in the same spot. Anchored
 * to the set's points like a `RotationBase`, so rotation replays pick it up at
 * the right moment.
 */
export interface LiveSubstitution {
  id: string;
  setIndex: number;
  /** The last point before it; null if made before the set's first point. */
  afterPointId: string | null;
  /** How many points the set had then — the fallback if that point is later removed. */
  afterCount: number;
  /** Player ids. */
  out: string;
  in: string;
  /** The player going off couldn't continue: no completed rally is needed first. */
  injury?: boolean;
  /** The player going off was expelled or disqualified: likewise forced (15.8). */
  sanction?: boolean;
  /**
   * Beyond the normal limits, because no legal substitution was possible for an
   * injured player (FIVB 15.7). Not one of the six, and whoever went off can't
   * return for the rest of the match.
   */
  exceptional?: boolean;
}

/**
 * Six court positions, index 0 = position 1 (the server's spot) through
 * index 5 = position 6. Empty where the scorer left it blank.
 */
export type Lineup<T> = (T | null)[];

/**
 * Where both teams stood at one moment of a set, and who was serving. The
 * current rotation is replayed from here through every later point, so a
 * corrected score always corrects the rotation too.
 */
export interface RotationBase {
  setIndex: number;
  /** Set right after this point of the set; null if before the first point. */
  afterPointId: string | null;
  /** How many points the set had then — the fallback if that point is later removed. */
  afterCount: number;
  serving: 'us' | 'them';
  /** Player ids. */
  us: Lineup<string>;
  /** The opponent's jersey numbers, as typed. */
  them: Lineup<string>;
  /**
   * Our Libero, when one is used. Never one of `us`: the Libero isn't part of
   * the line-up (FIVB 7.3.3) and comes on only for back-row players.
   */
  libero?: string;
  /** Players in `us` the Libero comes on for in the back row — usually the middle blockers. */
  liberoFor?: string[];
}

// --- Videos ---------------------------------------------------------------

/** A YouTube video saved to the team's library (match footage, drills...). */
export interface Video {
  id: string;
  categoryId: string;
  /** The 11-character YouTube video id; the source of the thumbnail and the link. */
  youtubeId: string;
  /**
   * The match this footage shows. Optional, and read leniently: if that match is
   * later deleted the video simply reads as unlinked, so Undo can bring it back.
   */
  matchId?: string;
  /** Fetched from YouTube when the video is added; absent if that was offline. */
  title?: string;
  author?: string;
  createdAt: string;
}

// --- Physical tests --------------------------------------------------------

/** What can be measured. Add a key here and in `PHYSICAL_METRICS` to track more. */
export type PhysicalMetric = 'height' | 'weight';

/** One testing session for one player: whatever was measured on that date. */
export interface Assessment {
  id: string;
  playerId: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  values: Partial<Record<PhysicalMetric, number>>;
  notes?: string;
  createdAt: string;
}
