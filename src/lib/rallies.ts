import { DEFAULT_RULES, type InferenceRules } from '@/lib/inference';
import { rallyServer } from '@/lib/reception';
import { onCourt, rotationState, setPoints, type Side } from '@/lib/rotation';
import type {
  Action,
  Evaluation,
  LiveMatch,
  LivePoint,
  Lineup,
  RallyLog,
  Reception,
  ReceptionEvaluation,
  SetScore,
  Skill,
} from '@/types';

/**
 * Where the three grades receptions had before the six-code scale sit on it.
 * Negativa meant "no quick attack possible": −.
 */
export const LEGACY_GRADE: Record<string, ReceptionEvaluation> = {
  perfect: '#',
  positive: '+',
  negative: '-',
};

/** A point saved before the six-code scale, with its reception grade as its code. */
export const upgradePoint = (point: LivePoint): LivePoint => {
  const old = point.reception as (Reception & { grade?: string }) | undefined;
  if (!old || !('grade' in old)) return point;
  const { grade, ...rest } = old;
  const evaluation = grade ? LEGACY_GRADE[grade] : undefined;
  const reception: Reception = { ...rest, ...(evaluation ? { evaluation } : {}) };
  const { reception: _dropped, ...without } = point;
  return reception.evaluation || reception.playerId ? { ...without, reception } : without;
};

/** A log, or a live match, with every point on the six-code scale. */
export const upgradeLog = <T extends RallyLog>(log: T): T => ({ ...log, points: log.points.map(upgradePoint) });

/** An action with its place in the rally: 1 for the first touch. */
export type SequencedAction = Action & { sequence: number };

/**
 * One rally as the statistics read it: everything a `LivePoint` stores, plus
 * what is replayed from the log around it.
 */
export interface Rally {
  /** The id of the point it decided. */
  id: string;
  setIndex: number;
  /** Its number within the set, from 1. */
  number: number;
  /** Who served it, when the log can tell (see `rallyServer`). */
  serving?: Side;
  /** Who stood in position 1 to serve it: our player's id, or their jersey number. */
  server?: string;
  winner: Side;
  scoreBefore: SetScore;
  scoreAfter: SetScore;
  /**
   * Sideout: the receiving team won it. Breakpoint: the serving team did.
   * Unknown when the server is.
   */
  pointPhase?: 'sideout' | 'breakpoint';
  /** No rally was played: a penalty card gave the point. */
  penalty: boolean;
  /**
   * Who stood where as it began, index 0 = position 1, our Libero included.
   * Only once the set's positions were entered.
   */
  usLineup?: Lineup<string>;
  /** Their jersey numbers, the same way. */
  themLineup?: Lineup<string>;
  /** Our setter's position, 1–6: the rotation, in Data Volley's terms. */
  usSetterPosition?: number;
  /** When its point was recorded. */
  at?: string;
  actions: SequencedAction[];
}

/** What `rallyActions` knows of a rally besides its point. */
export interface RallyContext {
  /** Who served it: our player's id, or their jersey number. */
  server?: string;
  rules?: InferenceRules;
}

/**
 * The touches of a rally. Recorded touch by touch, they are what was entered;
 * recorded point by point, they are read from how the point was explained —
 * the serve, our reception, then the touch that won or lost it:
 *
 * - the serve: ours graded, an ace S# or an error S=; theirs inferred from
 *   how we received it (`rules.serveFromReception`), marked `inferred`;
 * - our reception, graded, or R= on their ace;
 * - ours: kill A# (hard), tip A# (tip), block-out A#, block B#;
 * - theirs: our attack error A=, set error E=, our attack blocked A/, their
 *   attack A#.
 *
 * Faults that are no touch (net, invasion, rotation, cards, their errors) give
 * none: the point keeps them in `kind` and `cause`.
 */
export const rallyActions = (point: LivePoint, context: RallyContext = {}): Action[] => {
  if (point.actions) return point.actions;
  const { server, rules = DEFAULT_RULES } = context;
  const actions: Action[] = [];
  const add = (
    team: Side,
    skill: Skill,
    evaluation: Evaluation,
    playerId: string | undefined,
    extra: Partial<Action> = {},
  ) =>
    actions.push({
      id: `${point.id}.${actions.length + 1}`,
      team,
      skill,
      evaluation,
      ...(playerId ? { [team === 'us' ? 'playerId' : 'number']: playerId } : {}),
      ...(point.at ? { at: point.at } : {}),
      ...extra,
    });

  // Their serve and our reception of it.
  const received: Evaluation | undefined =
    point.cause === 'theirAce' ? '=' : point.reception?.evaluation;
  if (received) {
    add('them', 'S', rules.serveFromReception[received], server, { inferred: true });
    add('us', 'R', received, point.cause === 'theirAce' ? (point.playerId ?? point.reception?.playerId) : point.reception?.playerId);
    if (point.cause === 'theirAce') return actions;
  }

  // Our serve.
  const served: Evaluation | undefined =
    point.kind === 'ace' ? '#' : point.cause === 'serveError' ? '=' : point.serve;
  if (served) {
    add('us', 'S', served, (served === '#' || served === '=' ? point.playerId : undefined) ?? server);
  }

  if (point.team === 'us') {
    switch (point.kind) {
      case 'kill':
        add('us', 'A', '#', point.playerId, { hitType: 'H' });
        break;
      case 'tip':
        add('us', 'A', '#', point.playerId, { hitType: 'T' });
        break;
      case 'blockOut':
        add('us', 'A', '#', point.playerId);
        break;
      case 'block':
        add('us', 'B', '#', point.playerId);
        break;
    }
    return actions;
  }
  switch (point.cause) {
    case 'attackError':
      add('us', 'A', '=', point.playerId);
      break;
    case 'setError':
      add('us', 'E', '=', point.playerId);
      break;
    case 'theirBlock':
      add('us', 'A', '/', point.playerId);
      break;
    case 'theirAttack':
    case 'theirBlockOut':
      add('them', 'A', '#', undefined);
      break;
  }
  return actions;
};

/**
 * Every rally of a log, set by set, in order. `setters` are our players who
 * set: the first of them on court gives `usSetterPosition`.
 */
export const ralliesOf = (
  log: RallyLog,
  setters: ReadonlySet<string> = new Set(),
  rules: InferenceRules = DEFAULT_RULES,
): Rally[] => {
  const penalties = new Set((log.sanctions ?? []).flatMap((s) => s.pointId ?? []));

  // Who stood where as each rally began, from each set's entered positions.
  const lineups = new Map<string, { us: Lineup<string>; them: Lineup<string>; server?: string }>();
  for (const base of log.rotations ?? []) {
    rotationState(log, base, (point, serving, state) => {
      // The Libero never serves, so position 1 is always a regular player.
      const server = serving === 'us' ? state.us[0] : state.them[0];
      lineups.set(point.id, { us: onCourt(state), them: [...state.them], ...(server ? { server } : {}) });
    });
  }

  const setIndexes = [...new Set(log.points.map((p) => p.setIndex))].sort((a, b) => a - b);
  return setIndexes.flatMap((setIndex) => {
    const score = { us: 0, them: 0 };
    return setPoints(log, setIndex).map((point, index): Rally => {
      const serving = rallyServer(log, setIndex, index);
      const scoreBefore = { ...score };
      score[point.team] += 1;
      const where = lineups.get(point.id);
      const setter = where?.us.findIndex((id) => id !== null && setters.has(id)) ?? -1;
      const penalty = penalties.has(point.id);
      // A card's point had no serve: nobody to credit with one.
      const server = penalty ? undefined : where?.server;
      return {
        id: point.id,
        setIndex,
        number: index + 1,
        ...(serving ? { serving, pointPhase: point.team === serving ? 'breakpoint' : 'sideout' } : {}),
        ...(server ? { server } : {}),
        winner: point.team,
        scoreBefore,
        scoreAfter: { ...score },
        penalty,
        ...(where ? { usLineup: where.us, themLineup: where.them } : {}),
        ...(setter >= 0 ? { usSetterPosition: setter + 1 } : {}),
        ...(point.at ? { at: point.at } : {}),
        actions: rallyActions(point, { server, rules }).map((action, i) => ({ ...action, sequence: i + 1 })),
      };
    });
  });
};

/** What a finished match keeps of its live record: the log, without the match's details. */
export const rallyLogOf = (live: LiveMatch): RallyLog => ({
  bestOf: live.bestOf,
  points: live.points,
  closedSets: live.closedSets,
  ...(live.rotations ? { rotations: live.rotations } : {}),
  ...(live.substitutions ? { substitutions: live.substitutions } : {}),
  ...(live.sanctions ? { sanctions: live.sanctions } : {}),
  ...(live.timeouts ? { timeouts: live.timeouts } : {}),
});

/** Every one of our players a log names: on court, scoring, receiving, subbing, carded. */
export const logPlayerIds = (log: RallyLog): Set<string> => {
  const ids = new Set<string>();
  const add = (id: string | null | undefined) => id && ids.add(id);
  for (const point of log.points) {
    add(point.playerId);
    add(point.reception?.playerId);
    for (const action of point.actions ?? []) {
      if (action.team !== 'us') continue;
      add(action.playerId);
      add(action.target);
    }
  }
  for (const base of log.rotations ?? []) {
    base.us.forEach(add);
    add(base.libero);
    base.liberoFor?.forEach(add);
  }
  for (const sub of log.substitutions ?? []) {
    add(sub.out);
    add(sub.in);
  }
  for (const card of log.sanctions ?? []) add(card.playerId);
  return ids;
};

/**
 * The log with our players' ids swapped by `map` — for a match arriving from
 * another phone, where the same player may go by another id. Ids `map` doesn't
 * know stay as they are, so the replay keeps its shape.
 */
export const mapLogPlayers = (log: RallyLog, map: (id: string) => string | undefined): RallyLog => {
  const to = (id: string) => map(id) ?? id;
  const opt = (id: string | undefined) => (id === undefined ? undefined : to(id));
  const strip = <T extends object>(value: T): T =>
    Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
  return {
    ...log,
    points: log.points.map((point) =>
      strip({
        ...point,
        playerId: opt(point.playerId),
        reception: point.reception && strip({ ...point.reception, playerId: opt(point.reception.playerId) }),
        actions: point.actions?.map((a) =>
          a.team === 'us' ? strip({ ...a, playerId: opt(a.playerId), target: opt(a.target) }) : a,
        ),
      }),
    ),
    ...(log.rotations
      ? {
          rotations: log.rotations.map((base) =>
            strip({
              ...base,
              us: base.us.map((id) => (id === null ? null : to(id))),
              libero: opt(base.libero),
              liberoFor: base.liberoFor?.map(to),
            }),
          ),
        }
      : {}),
    ...(log.substitutions
      ? { substitutions: log.substitutions.map((s) => ({ ...s, out: to(s.out), in: to(s.in) })) }
      : {}),
    ...(log.sanctions
      ? { sanctions: log.sanctions.map((card) => strip({ ...card, playerId: opt(card.playerId) })) }
      : {}),
  };
};
