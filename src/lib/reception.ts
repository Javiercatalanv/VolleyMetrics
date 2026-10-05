import { rotationBaseFor, setPoints } from '@/lib/rotation';
import type { LiveMatch, LivePoint, ReceptionGrade } from '@/types';

/** Best first, the order a scorer reads them. */
export const GRADES: ReceptionGrade[] = ['perfect', 'positive', 'negative'];

/**
 * Who served the rally that decided a set's point `index`: whoever won the
 * rally before it — or, for the set's first, whoever the positions say serves
 * first. Unknown without that.
 */
export const rallyServer = (live: LiveMatch, setIndex: number, index: number): 'us' | 'them' | undefined => {
  const points = setPoints(live, setIndex);
  if (index > 0) return points[index - 1]?.team;
  const base = rotationBaseFor(live, setIndex);
  return base && base.afterPointId === null ? base.serving : undefined;
};

/**
 * The rally whose reception is ours to grade right now: the current set's last
 * one, when they served it. Only once the set's positions are in — that's how
 * the serve order is known — and never a point a penalty gave, which had no rally.
 */
export const receptionRally = (live: LiveMatch): LivePoint | undefined => {
  const setIndex = live.closedSets;
  if (!rotationBaseFor(live, setIndex)) return undefined;
  const points = setPoints(live, setIndex);
  const last = points[points.length - 1];
  if (!last || (live.sanctions ?? []).some((s) => s.pointId === last.id)) return undefined;
  return rallyServer(live, setIndex, points.length - 1) === 'them' ? last : undefined;
};
