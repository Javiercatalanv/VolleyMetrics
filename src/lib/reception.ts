import { rotationBaseFor, setPoints } from '@/lib/rotation';
import type { LiveMatch, LivePoint, RallyLog, ReceptionEvaluation, ServeEvaluation } from '@/types';

/** Best first, the order a scorer reads them. The error (=) is their ace. */
export const RECEPTION_CODES: ReceptionEvaluation[] = ['#', '+', '!', '-', '/'];

/** Our serve, best first; an ace (#) and an error (=) are the point's own. */
export const SERVE_CODES: ServeEvaluation[] = ['+', '!', '-', '/'];

/** Each code's name in the translations: `reception.grade.<slug>`, `serve.grade.<slug>`. */
export const CODE_SLUG = {
  '#': 'perfect',
  '+': 'positive',
  '!': 'ok',
  '-': 'negative',
  '/': 'over',
} as const;

/**
 * Who served the rally that decided a set's point `index`: whoever won the
 * rally before it — or, for the set's first, whoever the positions say serves
 * first. Unknown without that.
 */
export const rallyServer = (live: RallyLog, setIndex: number, index: number): 'us' | 'them' | undefined => {
  const points = setPoints(live, setIndex);
  if (index > 0) return points[index - 1]?.team;
  const base = rotationBaseFor(live, setIndex);
  return base && base.afterPointId === null ? base.serving : undefined;
};

/**
 * The current set's last rally, when `side` served it. Only once the set's
 * positions are in — that's how the serve order is known — and never a point a
 * penalty gave, which had no rally.
 */
const lastRallyServedBy = (live: LiveMatch, side: 'us' | 'them'): LivePoint | undefined => {
  const setIndex = live.closedSets;
  if (!rotationBaseFor(live, setIndex)) return undefined;
  const points = setPoints(live, setIndex);
  const last = points[points.length - 1];
  if (!last || (live.sanctions ?? []).some((s) => s.pointId === last.id)) return undefined;
  return rallyServer(live, setIndex, points.length - 1) === side ? last : undefined;
};

/** The rally whose reception is ours to grade right now: the last one, when they served it. */
export const receptionRally = (live: LiveMatch) => lastRallyServedBy(live, 'them');

/** The rally whose serve is ours to grade right now: the last one, when we served it. */
export const serveRally = (live: LiveMatch) => lastRallyServedBy(live, 'us');
