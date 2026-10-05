// Volleyball scoring rules and the live -> saved match conversion.
import assert from 'node:assert/strict';

import {
  canScore, closedSetScores, liveBelongsTo, currentScore, currentSetIsComplete,
  isMatchComplete, isSetComplete, lastPointOf, lastUsPoint, setsToWin, setsWon, targetFor, toMatch,
} from '@/lib/live';
import type { LiveMatch, LivePoint, LossCause, PointKind } from '@/types';

let seq = 0;
const base = (bestOf: 3 | 5 = 5): LiveMatch => ({
  id: 'l1', opponent: 'Rival', date: '2026-09-23', venue: 'home', bestOf,
  startedAt: '2026-09-23T18:00:00.000Z', points: [], closedSets: 0,
});

// Mirrors the store's reducers so the rules are tested against real transitions.
const add = (l: LiveMatch, team: 'us' | 'them'): LiveMatch =>
  ({ ...l, points: [...l.points, { id: `p${seq++}`, team, setIndex: l.closedSets } as LivePoint] });
const close = (l: LiveMatch): LiveMatch => ({ ...l, closedSets: l.closedSets + 1 });
const minus = (l: LiveMatch, team: 'us' | 'them'): LiveMatch => {
  for (let i = l.points.length - 1; i >= 0; i -= 1) {
    if (l.points[i].setIndex === l.closedSets && l.points[i].team === team) {
      const points = [...l.points];
      points.splice(i, 1);
      return { ...l, points };
    }
  }
  return l;
};
const attribute = (l: LiveMatch, playerId: string | undefined, kind: PointKind): LiveMatch => {
  const i = [...l.points].reverse().findIndex((p) => p.setIndex === l.closedSets && p.team === 'us');
  if (i < 0) return l;
  const idx = l.points.length - 1 - i;
  const points = [...l.points];
  points[idx] = { ...points[idx], playerId, kind };
  return { ...l, points };
};
const opponentError = (l: LiveMatch) => attribute(l, undefined, 'opponentError');
const run = (l: LiveMatch, us: number, them: number) => {
  let cur = l;
  for (let i = 0; i < us; i++) cur = add(cur, 'us');
  for (let i = 0; i < them; i++) cur = add(cur, 'them');
  return cur;
};

// --- set targets: deciding set is short
assert.equal(targetFor(0, 5), 25);
assert.equal(targetFor(3, 5), 25);
assert.equal(targetFor(4, 5), 15, '5th set of a best-of-5 goes to 15');
assert.equal(targetFor(2, 3), 15, '3rd set of a best-of-3 goes to 15');
assert.equal(setsToWin(5), 3);
assert.equal(setsToWin(3), 2);

// --- win by two
assert.equal(isSetComplete({ us: 25, them: 20 }, 25), true);
assert.equal(isSetComplete({ us: 25, them: 24 }, 25), false, '25-24 is not a set');
assert.equal(isSetComplete({ us: 26, them: 24 }, 25), true);
assert.equal(isSetComplete({ us: 30, them: 29 }, 25), false, 'deuce continues indefinitely');
assert.equal(isSetComplete({ us: 24, them: 22 }, 25), false, 'must reach the target');
assert.equal(isSetComplete({ us: 15, them: 13 }, 15), true);

// --- a full deuce set
let m = run(base(), 24, 24);
assert.equal(currentSetIsComplete(m), false);
m = add(m, 'us');
assert.equal(currentSetIsComplete(m), false, '25-24 still not complete');
m = add(m, 'us');
assert.deepEqual(currentScore(m), { us: 26, them: 24 });
assert.equal(currentSetIsComplete(m), true);

// --- −1 takes a point off one side, in the current set only
let u = run(base(), 24, 20);
u = minus(u, 'them');
assert.deepEqual(currentScore(u), { us: 24, them: 19 });
u = close(run(u, 1, 0));
assert.deepEqual(closedSetScores(u), [{ us: 25, them: 19 }]);
assert.equal(minus(u, 'us'), u, 'a closed set is never touched by −1');

// --- −1 on a side with no points in this set is a no-op
assert.equal(minus(base(), 'us').points.length, 0);

// --- match completion at three sets, and not before
let full = base();
for (const [us, them] of [[25, 20], [25, 22], [20, 25]] as const) {
  full = run(full, us, them);
  full = close(full);
}
assert.deepEqual(setsWon(full), { us: 2, them: 1 });
assert.equal(isMatchComplete(full), false, '2-1 is not a win in best-of-5');
full = run(full, 25, 18);
full = close(full);
assert.deepEqual(setsWon(full), { us: 3, them: 1 });
assert.equal(isMatchComplete(full), true);

// best-of-3 ends at two
let short3 = base(3);
short3 = close(run(short3, 25, 20));
assert.equal(isMatchComplete(short3), false);
short3 = close(run(short3, 25, 21));
assert.equal(isMatchComplete(short3), true);

// --- attribution targets the last point scored by us, in the current set
let a = run(base(), 2, 1);            // us, us, them
assert.equal(lastUsPoint(a)?.playerId, undefined);
a = attribute(a, 'p1', 'kill');
assert.equal(lastUsPoint(a)?.playerId, 'p1');
assert.equal(lastUsPoint(a)?.kind, 'kill');
a = attribute(a, 'p2', 'ace');
assert.equal(lastUsPoint(a)?.playerId, 'p2', 're-attributing corrects the same point');
assert.equal(a.points.filter((p) => p.playerId).length, 1, 'no other point is touched');

// attribution never reaches back into a closed set
let b = close(run(base(), 25, 20));
assert.equal(lastUsPoint(b), undefined, 'new set has no us-point yet');

// --- conversion to a saved match
let c = base();
c = close(run(c, 25, 20));
c = run(c, 3, 1);
c = attribute(c, 'p1', 'kill');
c = add(c, 'us');
c = attribute(c, 'p1', 'ace');
c = add(c, 'us');
c = attribute(c, 'p2', 'block');
const saved = toMatch(c);
assert.deepEqual(saved.sets, [{ us: 25, them: 20 }, { us: 5, them: 1 }], 'in-progress set is kept');
assert.equal(saved.opponent, 'Rival');
const p1 = saved.stats.find((s) => s.playerId === 'p1')!;
const p2 = saved.stats.find((s) => s.playerId === 'p2')!;
assert.equal(p1.kills, 1);
assert.equal(p1.aces, 1);
assert.equal(p1.attackAttempts, 1, 'a kill also counts an attempt');
assert.equal(p2.blocks, 1);
assert.equal(p1.digs, 0, 'unattributable columns stay zero for the editor');
assert.equal(saved.stats.length, 2, 'only credited players get a stat line');

// --- stats by set: each set keeps its own figures, and they add up to the match's
{
  let s = base();
  s = attribute(add(s, 'us'), 'p1', 'kill');
  s = attribute(add(s, 'us'), 'p2', 'ace');
  s = opponentError(add(s, 'us'));
  s = close(run(s, 22, 25)); // fill out set 1 with uncredited points, then start set 2
  s = attribute(add(s, 'us'), 'p1', 'kill');
  s = attribute(add(s, 'us'), 'p1', 'block');
  const m = toMatch(s);
  assert.equal(m.setStats?.length, m.sets.length, 'one entry per set, in order');
  const [first, second] = m.setStats!;
  const line = (set: typeof first, id: string) => set.stats.find((x) => x.playerId === id);
  assert.deepEqual([line(first, 'p1')?.kills, line(first, 'p2')?.aces, first.opponentErrors], [1, 1, 1]);
  assert.deepEqual([line(second, 'p1')?.kills, line(second, 'p1')?.blocks, line(second, 'p2')], [1, 1, undefined]);
  assert.equal(second.opponentErrors, undefined, 'none in that set, so none saved');
  assert.equal(line(first, 'p1')!.kills + line(second, 'p1')!.kills, m.stats.find((x) => x.playerId === 'p1')!.kills, 'sets add up to the match');

  // Nothing credited, nothing to split by set.
  assert.equal(toMatch(run(base(), 5, 3)).setStats, undefined);
}

// tips and opponent errors: the points that aren't a kill, ace or block
{
  let d = run(base(), 1, 0);
  d = attribute(d, 'p1', 'tip');
  d = opponentError(add(d, 'us'));
  d = opponentError(add(d, 'us'));
  d = attribute(add(d, 'us'), 'p1', 'kill');
  d = attribute(add(d, 'us'), 'p2', 'blockOut');
  const m = toMatch(d);
  const ana = m.stats.find((s) => s.playerId === 'p1')!;
  assert.equal(ana.tips, 1);
  assert.equal(ana.kills, 1, 'a tip is not a kill');
  assert.equal(ana.attackAttempts, 2, 'both were scoring attacks');
  assert.equal(m.opponentErrors, 2, 'opponent errors go to the team');
  const beto = m.stats.find((s) => s.playerId === 'p2')!;
  assert.deepEqual([beto.blockOuts, beto.kills, beto.attackAttempts], [1, 0, 1], 'a usa: an attack that scored off the block');
  assert.equal(m.stats.length, 2, 'opponent errors credit no player');

  // Re-classifying corrects it: an opponent error that was really p2's block.
  const fixed = attribute(opponentError(run(base(), 1, 0)), 'p2', 'block');
  assert.equal(toMatch(fixed).opponentErrors, undefined, 'none left, so none saved');
  assert.equal(toMatch(fixed).stats[0].blocks, 1);
}

// --- their points: the cause, and the error of the player named (as FIVB statistics count it)
{
  const explain = (l: LiveMatch, cause: LossCause, playerId?: string): LiveMatch => {
    const i = [...l.points].reverse().findIndex((p) => p.setIndex === l.closedSets && p.team === 'them');
    const idx = l.points.length - 1 - i;
    const points = [...l.points];
    points[idx] = { ...points[idx], cause, playerId };
    return { ...l, points };
  };
  let e = base();
  e = explain(add(e, 'them'), 'theirBlock', 'p1');
  e = explain(add(e, 'them'), 'theirAce', 'p2');
  e = explain(add(e, 'them'), 'serveError', 'p3');
  e = explain(add(e, 'them'), 'setError', 'p1');
  e = explain(add(e, 'them'), 'netTouch', 'p2');
  e = explain(add(e, 'them'), 'rotationFault', 'p3');
  e = explain(add(e, 'them'), 'theirAttack');
  e = add(e, 'them'); // never explained
  const m = toMatch(e);
  const byId = (id: string) => m.stats.find((s) => s.playerId === id)!;
  assert.deepEqual([byId('p1').attackErrors, byId('p1').attackAttempts], [1, 1], 'being blocked is an attack error');
  assert.deepEqual([byId('p2').receptionErrors, byId('p2').receptions], [1, 1], 'an ace is a reception error');
  assert.equal(byId('p3').serveErrors, 1);
  assert.equal(byId('p1').setErrors, 1);
  assert.equal(byId('p2').faults, 1, 'a net touch is a fault');
  assert.equal(byId('p3').faults, 0, 'a rotation fault is the team’s, never one player’s');
  assert.deepEqual(m.pointsLost, {
    theirBlock: 1, theirAce: 1, serveError: 1, setError: 1, netTouch: 1, rotationFault: 1, theirAttack: 1,
  }, 'the point never explained is left out');
  assert.equal(toMatch(add(base(), 'them')).pointsLost, undefined, 'nothing explained, nothing saved');
  assert.equal(lastPointOf(e, 'them')?.cause, undefined, 'the last one is still open');
}

// an empty trailing set is not saved
const clean = toMatch(close(run(base(), 25, 20)));
assert.deepEqual(clean.sets, [{ us: 25, them: 20 }]);

console.log('All live-scoring assertions passed.');

// --- scoring locks once a set or the match is won
let lock = run(base(3), 24, 24);
assert.equal(canScore(lock), true, '24-24 is still being played');
lock = add(lock, 'us');
assert.equal(canScore(lock), true, '25-24 is still being played');
lock = add(lock, 'us');
assert.equal(canScore(lock), false, '26-24 ends the set: no more points until it is closed');
assert.equal(canScore(minus(lock, 'us')), true, '−1 on the winning point reopens scoring');
lock = close(lock);
assert.equal(canScore(lock), true, 'the next set can be scored after closing');
lock = close(run(lock, 25, 20));
assert.equal(isMatchComplete(lock), true);
assert.equal(canScore(lock), false, 'nothing can be scored after the match is won');
assert.equal(toMatch(lock).sets.length, 2, 'a won match never gains a phantom extra set');
let decider = run(close(run(close(run(base(3), 25, 20)), 20, 25)), 14, 14);
assert.equal(canScore(decider), true, '14-14 in the deciding set is still being played');
decider = run(decider, 2, 0);
assert.equal(canScore(decider), false, '16-14 ends the deciding set');

console.log('All live-scoring lock assertions passed.');

// --- a live match only shows in its own category
assert.equal(liveBelongsTo({ ...base(), categoryId: 'sub18' }, 'sub18'), true);
assert.equal(liveBelongsTo({ ...base(), categoryId: 'sub18' }, 'sub20'), false, 'hidden in other categories');
assert.equal(liveBelongsTo(base(), 'sub20'), true, 'one from before categories shows everywhere');

console.log('All live-category assertions passed.');
