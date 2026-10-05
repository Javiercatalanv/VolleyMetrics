// Grading our reception of their serve, and the score it feeds:
// # +2, + +1, − −1 (an ace against −1 too), attack point +1, ace +1.
import assert from 'node:assert/strict';

import { toMatch } from '@/lib/live';
import { rallyServer, receptionRally } from '@/lib/reception';
import { withSanction } from '@/lib/sanctions';
import { gradedReceptions, metricValue, performanceScore, positiveReceptionPct } from '@/lib/stats';
import { emptyStat, type LiveMatch, type LivePoint, type Reception } from '@/types';

let seq = 0;
const id = () => `r${seq++}`;
const start = (serving: 'us' | 'them', withPositions = true): LiveMatch => ({
  id: 'l', opponent: 'Rival', date: '2026-09-28', venue: 'home', bestOf: 5, startedAt: '',
  closedSets: 0, points: [],
  ...(withPositions
    ? { rotations: [{ setIndex: 0, afterPointId: null, afterCount: 0, serving, us: ['a', 'b', 'c', 'd', 'e', 'f'], them: [null, null, null, null, null, null] }] }
    : {}),
});
const point = (l: LiveMatch, team: 'us' | 'them', extra: Partial<LivePoint> = {}): LiveMatch =>
  ({ ...l, points: [...l.points, { id: id(), team, setIndex: l.closedSets, ...extra }] });
const grade = (l: LiveMatch, reception: Reception): LiveMatch => ({
  ...l,
  points: l.points.map((p, i) => (i === l.points.length - 1 ? { ...p, reception } : p)),
});

// --- who served each rally: whoever won the one before; the positions say who served first
{
  let l = start('them');
  l = point(point(point(l, 'them'), 'us'), 'them');
  assert.equal(rallyServer(l, 0, 0), 'them', 'they serve first');
  assert.equal(rallyServer(l, 0, 1), 'them', 'they won it, they serve again');
  assert.equal(rallyServer(l, 0, 2), 'us', 'we won it back');
}

// --- the reception to grade: the last rally, when they served it
{
  let l = point(start('them'), 'us'); // they served, we sided out
  assert.equal(receptionRally(l)?.id, l.points[0].id);
  l = point(l, 'them'); // we served that one
  assert.equal(receptionRally(l), undefined, 'our own serve: nothing to receive');
  l = point(l, 'us'); // they served again, after winning the last one
  assert.ok(receptionRally(l), 'their serve again');
  assert.equal(receptionRally(point(start('them', false), 'us')), undefined, 'no positions, no serve order');
  // A point from a penalty had no rally, so no serve to receive.
  const penalised = withSanction(point(start('us'), 'them'), { team: 'us', kind: 'penalty', member: 'coach' }, id)!.live;
  assert.equal(receptionRally(penalised), undefined);
}

// --- grades go into the receiver's stat line, whoever won the rally
{
  let l = start('them');
  l = grade(point(l, 'us'), { grade: 'perfect', playerId: 'libero' });
  l = grade(point(l, 'them'), { grade: 'positive', playerId: 'libero' }); // we served: skipped by the UI, but counted if graded
  l = grade(point(l, 'them'), { grade: 'negative', playerId: 'oh1' });
  l = grade(point(l, 'us'), { grade: 'perfect' }); // nobody named: counts for nobody
  const stats = toMatch(l).stats;
  const libero = stats.find((s) => s.playerId === 'libero')!;
  assert.deepEqual([libero.receptionPerfect, libero.receptionPositive, libero.receptions], [1, 1, 2]);
  assert.equal(stats.find((s) => s.playerId === 'oh1')!.receptionNegative, 1);
}

// --- an ace against us is the reception's error: never counted twice
{
  let l = point(start('them'), 'them', { cause: 'theirAce', playerId: 'oh1' });
  l = grade(l, { grade: 'negative', playerId: 'oh1' });
  const oh1 = toMatch(l).stats.find((s) => s.playerId === 'oh1')!;
  assert.deepEqual(
    [oh1.receptionErrors, oh1.receptionNegative, oh1.receptions],
    [1, 0, 1],
    'one reception, as an error',
  );
}

// --- the score
{
  const line = {
    ...emptyStat('p'),
    receptionPerfect: 3, receptionPositive: 4, receptionNegative: 2, receptionErrors: 1,
    kills: 5, tips: 2, blockOuts: 2, aces: 1, blocks: 3, digs: 9,
  };
  assert.equal(
    performanceScore(line),
    3 * 2 + 4 - 2 - 1 + (5 + 2 + 2) + 1,
    'every attack point counts, usas included; blocks and digs aren’t part of it',
  );
  assert.equal(gradedReceptions(line), 10);
  assert.equal(positiveReceptionPct(line), 7 / 10);
  assert.equal(positiveReceptionPct(emptyStat('x')), null, 'nothing graded, nothing to divide');
  assert.equal(metricValue({ ...line }, 'score'), performanceScore(line), 'the leaderboard ranks by it too');
}

console.log('All reception assertions passed.');
