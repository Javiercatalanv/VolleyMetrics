// Substitutions (FIVB Rule 15): limits, starter–substitute pairs, the rally
// between requests, exceptional substitutions, and where subs land in the rotation.
import assert from 'node:assert/strict';

import { lineupNow, rotationState } from '@/lib/rotation';
import {
  MAX_SUBSTITUTIONS,
  barredFromMatch,
  regularCount,
  substitutionOptions,
} from '@/lib/substitutions';
import type { LiveMatch, LiveSubstitution, Player, Position } from '@/types';

const player = (id: string, number: number, position: Position = 'outside'): Player => ({
  id, categoryIds: ['c'], number, name: id, positions: [position], active: true, createdAt: '',
});
// Starters s1–s6, bench b1–b6, and a libero.
const starters = [1, 2, 3, 4, 5, 6].map((n) => player(`s${n}`, n));
const bench = [7, 8, 9, 10, 11, 12].map((n) => player(`b${n - 6}`, n));
const libero = player('lib', 13, 'libero');
const roster = [...starters, ...bench, libero];

let seq = 0;
const start = (): LiveMatch => ({
  id: 'l', opponent: 'Rival', date: '2026-09-26', venue: 'home', bestOf: 5, startedAt: '',
  closedSets: 0, points: [],
  rotations: [{
    setIndex: 0, afterPointId: null, afterCount: 0, serving: 'us',
    us: starters.map((p) => p.id), them: [null, null, null, null, null, null],
  }],
});

// Mirror the store's reducers, so the rules are checked against real transitions.
const point = (l: LiveMatch, team: 'us' | 'them'): LiveMatch =>
  ({ ...l, points: [...l.points, { id: `p${seq++}`, team, setIndex: l.closedSets }] });
const sub = (l: LiveMatch, out: string, into: string, extra: Partial<LiveSubstitution> = {}): LiveMatch => {
  const inSet = l.points.filter((p) => p.setIndex === l.closedSets);
  const s: LiveSubstitution = {
    id: `s${seq++}`, setIndex: l.closedSets, afterPointId: inSet[inSet.length - 1]?.id ?? null,
    afterCount: inSet.length, out, in: into, ...extra,
  };
  return { ...l, substitutions: [...(l.substitutions ?? []), s] };
};
/** Everyone not on court right now. */
const benchOf = (l: LiveMatch) => {
  const onCourt = new Set(lineupNow(l));
  return roster.filter((p) => !onCourt.has(p.id));
};
const options = (l: LiveMatch, out: string, injury = false) =>
  substitutionOptions(l, out, benchOf(l), injury);
const allowed = (l: LiveMatch, out: string, injury = false) =>
  options(l, out, injury).candidates.filter((c) => c.verdict.ok).map((c) => c.player.id);
const verdictFor = (l: LiveMatch, out: string, into: string, injury = false) =>
  options(l, out, injury).candidates.find((c) => c.player.id === into)!.verdict;

// --- a starter can go off for anyone fresh from the bench — but never for the libero
let live = start();
assert.deepEqual(allowed(live, 's1'), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
assert.deepEqual(verdictFor(live, 's1', 'lib'), { ok: false, reason: 'libero' });

// --- whoever is named Libero in the rotation can't be substituted in either, whatever their position
{
  const l = start();
  const named: LiveMatch = { ...l, rotations: [{ ...l.rotations![0], libero: 'b6', liberoFor: ['s3'] }] };
  assert.deepEqual(verdictFor(named, 's1', 'b6'), { ok: false, reason: 'libero' });
}

// --- the substitute takes the starter's exact spot, and follows the rotation from there
live = sub(live, 's2', 'b1');
assert.deepEqual(lineupNow(live), ['s1', 'b1', 's3', 's4', 's5', 's6']);
live = point(point(live, 'them'), 'us'); // side-out, then we win it back: we rotate once
assert.equal(lineupNow(live)![0], 'b1', 'b1 moved from 2 to 1, where s2 would have been');

// --- the pair is locked: b1 goes off only for s2, and s2 comes back only for b1
assert.deepEqual(allowed(live, 'b1'), ['s2']);
assert.deepEqual(verdictFor(live, 'b1', 'b2'), { ok: false, reason: 'onlyPartner', playerId: 's2' });
assert.deepEqual(verdictFor(live, 's3', 's2'), { ok: false, reason: 'starterOff', playerId: 'b1' });

// --- once s2 is back, the pair has played out
live = sub(live, 'b1', 's2');
assert.equal(regularCount(live, 0), 2);
live = point(live, 'us');
assert.deepEqual(options(live, 's2').blocked, { reason: 'cameBack' }, 's2 can’t go off again');
assert.deepEqual(verdictFor(live, 's3', 'b1'), { ok: false, reason: 'playedOut' }, 'b1 can’t come on again');

// --- a completed rally is needed between two separate requests (15.2.3)
{
  let l = sub(start(), 's1', 'b1');
  assert.deepEqual(options(l, 'b1').blocked, { reason: 'needsRally' }, 'no going straight back');
  assert.ok(allowed(l, 's3').includes('b2'), 'another pair in the same request is fine');
  assert.deepEqual(allowed(l, 'b1', true), ['s1'], 'an injury doesn’t have to wait');
  l = point(l, 'them');
  assert.deepEqual(allowed(l, 'b1'), ['s1'], 'after a rally it may');
}

// --- six per set (15.1), then only an injury allows an exceptional substitution
{
  let l = start();
  for (let i = 1; i <= MAX_SUBSTITUTIONS; i += 1) l = point(sub(l, `s${i}`, `b${i}`), 'us');
  assert.equal(regularCount(l, 0), 6);
  assert.deepEqual(options(l, 'b3').blocked, { reason: 'limit' });
  assert.deepEqual(allowed(l, 'b3'), [], 'not even the pair: the limit comes first');

  // b3 gets hurt: s3 could come back legally, but not with six used — so it's exceptional.
  const hurt = options(l, 'b3', true);
  assert.equal(hurt.exceptional, true);
  assert.deepEqual(
    hurt.candidates.filter((c) => c.verdict.ok).map((c) => c.player.id),
    ['s1', 's2', 's3', 's4', 's5', 's6'],
    'anyone off court, even used players — never the libero',
  );
  l = sub(l, 'b3', 's5', { injury: true, exceptional: true });
  assert.equal(regularCount(l, 0), 6, 'exceptional ones don’t count toward the six');
  assert.ok(barredFromMatch(l).has('b3'));

  // b3 can't come back — not this set, not the next.
  const next: LiveMatch = {
    ...l, closedSets: 1,
    rotations: [...(l.rotations ?? []), { ...l.rotations![0], setIndex: 1 }],
  };
  assert.deepEqual(verdictFor(next, 's1', 'b3'), { ok: false, reason: 'barred' });
  assert.deepEqual(allowed(next, 's1'), ['b1', 'b2', 'b4', 'b5', 'b6'], 'a new set starts with fresh limits');
}

// --- an injury with a legal option available uses it: no exceptional substitution
{
  const l = sub(start(), 's1', 'b1');
  const hurt = options(point(l, 'us'), 'b1', true);
  assert.equal(hurt.exceptional, false);
  assert.deepEqual(hurt.candidates.filter((c) => c.verdict.ok).map((c) => c.player.id), ['s1']);
}

// --- casebook 4.10: the only legal replacement is gone, so it has to be exceptional
{
  let l = point(sub(start(), 's1', 'b1'), 'us');
  l = point(sub(l, 'b1', 'b2', { injury: true, exceptional: true }), 'us'); // pretend: b1 hurt, limit hit
  // b2 came on exceptionally; s1's partner b1 is barred, so s1 can never come back legally.
  assert.deepEqual(verdictFor(l, 's3', 's1'), { ok: false, reason: 'starterOff', playerId: 'b1' });
  assert.equal(options(l, 'b2').blocked, undefined, 'b2 is treated like anyone else from here');
}

// --- positions re-entered mid-set already include earlier substitutions
{
  let l = point(sub(start(), 's1', 'b1'), 'them');
  const now = rotationState(l, l.rotations![0]);
  l = {
    ...l,
    rotations: [{ ...l.rotations![0], afterPointId: l.points[0].id, afterCount: 1, us: now.us, serving: 'them' }],
  };
  assert.deepEqual(lineupNow(l), now.us, 'not applied twice');
  assert.deepEqual(allowed(point(l, 'us'), 'b1'), ['s1'], 'the pair still holds');
}

// --- taking off the point a substitution followed keeps it in place
{
  let l = point(point(start(), 'us'), 'us');
  l = sub(l, 's1', 'b1');
  const corrected = { ...l, points: l.points.slice(0, 1) };
  assert.deepEqual(lineupNow(corrected), ['b1', 's2', 's3', 's4', 's5', 's6']);
}

console.log('All substitution assertions passed.');
