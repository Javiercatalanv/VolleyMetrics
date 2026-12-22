import { canScore } from '@/lib/live';
import { RECEPTION_CODES, SERVE_CODES, rallyServer } from '@/lib/reception';
import { playersOnCourt, rotationBaseFor, serveCredits, setPoints } from '@/lib/rotation';
import { causeNamesPlayer } from '@/lib/stats';
import type {
  LiveMatch,
  LivePoint,
  LossCause,
  Player,
  PointKind,
  ReceptionEvaluation,
  ServeEvaluation,
} from '@/types';

/** The letter that says how we won a point, on the desktop scoring screen. */
export const KIND_KEYS: Record<PointKind, string> = {
  kill: 'R',
  tip: 'T',
  blockOut: 'U',
  ace: 'A',
  block: 'B',
  opponentError: 'E',
};

/** The letter that says why they won one. A sanction's point is noted with its card. */
export const CAUSE_KEYS: Record<Exclude<LossCause, 'sanction'>, string> = {
  theirAttack: 'R',
  theirBlockOut: 'U',
  theirBlock: 'B',
  theirAce: 'A',
  serveError: 'S',
  attackError: 'F',
  setError: 'M',
  netTouch: 'N',
  invasion: 'I',
  rotationFault: 'O',
  otherError: 'X',
};

export type PointDetails = Pick<LivePoint, 'kind' | 'cause' | 'playerId'>;

export type LiveCommand =
  | { type: 'point'; team: 'us' | 'them' }
  | { type: 'undo' }
  | { type: 'classify'; pointId: string; details: PointDetails }
  | { type: 'reception'; pointId: string; evaluation?: ReceptionEvaluation; playerId?: string }
  | { type: 'serve'; pointId: string; evaluation: ServeEvaluation | undefined };

/** Whether a penalty gave this point: it had no rally, so there is nothing to say about it. */
export const isPenaltyPoint = (live: LiveMatch, point: LivePoint) =>
  (live.sanctions ?? []).some((s) => s.pointId === point.id);

/** Who served one rally of a set whose positions are in; undefined when that isn't known. */
export const servedRally = (live: LiveMatch, point: LivePoint): 'us' | 'them' | undefined => {
  if (!rotationBaseFor(live, point.setIndex) || isPenaltyPoint(live, point)) return undefined;
  const index = setPoints(live, point.setIndex).findIndex((p) => p.id === point.id);
  return index < 0 ? undefined : rallyServer(live, point.setIndex, index);
};

/**
 * Whether the rally's serve or reception is ours to grade. An ace and a serve
 * error are graded by the point itself, whichever side it was.
 */
export const gradable = (live: LiveMatch, point: LivePoint): 'serve' | 'reception' | undefined => {
  const server = servedRally(live, point);
  if (server === 'them') return point.cause === 'theirAce' && point.playerId ? undefined : 'reception';
  if (server === 'us') return point.kind === 'ace' || point.cause === 'serveError' ? undefined : 'serve';
  return undefined;
};

/** Our players on court in one rally, when the positions say; the match cut at that point. */
export const courtInRally = (live: LiveMatch, point: LivePoint): string[] | undefined => {
  const index = live.points.findIndex((p) => p.id === point.id);
  return playersOnCourt({ ...live, points: live.points.slice(0, index + 1), closedSets: point.setIndex });
};

/**
 * A point after saying how it was won. The player stays named, since it's usually
 * a correction — except where nobody of ours is involved, and on an ace or a
 * serve error, which belong to whoever served.
 */
export const withKind = (live: LiveMatch, point: LivePoint, kind: PointKind): PointDetails => ({
  kind,
  playerId:
    kind === 'opponentError'
      ? undefined
      : kind === 'ace'
        ? (serveCredits(live).get(point.id) ?? point.playerId)
        : point.playerId,
});

export const withCause = (live: LiveMatch, point: LivePoint, cause: LossCause): PointDetails => ({
  cause,
  playerId: !causeNamesPlayer(cause)
    ? undefined
    : cause === 'serveError'
      ? (serveCredits(live).get(point.id) ?? point.playerId)
      : point.playerId,
});

/** A point after naming a player: the scorer on ours, whoever erred on theirs. Again clears it. */
export const withPlayer = (point: LivePoint, playerId: string): PointDetails | null => {
  const next = point.playerId === playerId ? undefined : playerId;
  if (point.team === 'us') {
    const kind = point.kind && point.kind !== 'opponentError' ? point.kind : 'kill';
    return { kind, playerId: next };
  }
  return point.cause && causeNamesPlayer(point.cause) ? { cause: point.cause, playerId: next } : null;
};

/**
 * Who a jersey number typed now would name: the scorer (or whoever erred) while
 * the point has a cause and nobody named; otherwise, on their serve, the receiver.
 */
export const numberTarget = (live: LiveMatch, point: LivePoint): 'point' | 'receiver' | null => {
  const names =
    point.team === 'us' ? point.kind !== 'opponentError' : !!point.cause && causeNamesPlayer(point.cause);
  const said = point.team === 'us' ? !!point.kind : !!point.cause;
  if (names && said && !point.playerId) return 'point';
  if (gradable(live, point) === 'reception') return 'receiver';
  return names && !isPenaltyPoint(live, point) ? 'point' : null;
};

/** What a jersey number does to a rally; null if that number isn't on court. */
export const commandForNumber = (
  live: LiveMatch,
  point: LivePoint,
  target: 'point' | 'receiver',
  number: number,
  players: Player[],
): LiveCommand | null => {
  const court = courtInRally(live, point);
  const player = players.find((p) => p.number === number && (!court || court.includes(p.id)));
  if (!player) return null;
  if (target === 'receiver') return {
      type: 'reception',
      pointId: point.id,
      evaluation: point.reception?.evaluation,
      playerId: player.id,
    };
  // Typing the number already there keeps it: only a click clears a name.
  if (point.playerId === player.id) return null;
  const details = withPlayer(point, player.id);
  return details ? { type: 'classify', pointId: point.id, details } : null;
};

/**
 * What a key does on the desktop scoring screen: ← and → score, Backspace takes
 * the last point off, a letter says how `point` was won and # + ! - / grade its
 * serve or reception. Null for keys that do nothing right now.
 */
export const commandForKey = (
  live: LiveMatch,
  point: LivePoint | undefined,
  key: string,
): LiveCommand | null => {
  if (key === 'ArrowLeft' || key === 'ArrowRight')
    return canScore(live) ? { type: 'point', team: key === 'ArrowLeft' ? 'us' : 'them' } : null;
  if (key === 'Backspace') return setPoints(live, live.closedSets).length > 0 ? { type: 'undo' } : null;
  if (!point || isPenaltyPoint(live, point)) return null;

  const side = gradable(live, point);
  const received = side === 'reception' && RECEPTION_CODES.find((c) => c === key);
  if (received)
    return {
      type: 'reception',
      pointId: point.id,
      evaluation: point.reception?.evaluation === received ? undefined : received,
      playerId: point.reception?.playerId,
    };
  const served = side === 'serve' && SERVE_CODES.find((c) => c === key);
  if (served)
    return { type: 'serve', pointId: point.id, evaluation: point.serve === served ? undefined : served };

  const letter = key.length === 1 ? key.toUpperCase() : '';
  if (point.team === 'us') {
    const kind = (Object.keys(KIND_KEYS) as PointKind[]).find((k) => KIND_KEYS[k] === letter);
    return kind ? { type: 'classify', pointId: point.id, details: withKind(live, point, kind) } : null;
  }
  const cause = (Object.keys(CAUSE_KEYS) as (keyof typeof CAUSE_KEYS)[]).find((c) => CAUSE_KEYS[c] === letter);
  return cause ? { type: 'classify', pointId: point.id, details: withCause(live, point, cause) } : null;
};
