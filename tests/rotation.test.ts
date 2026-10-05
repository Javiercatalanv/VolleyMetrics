// Rotation: clockwise order, the side-out rule, and replaying a set from its base.
import assert from 'node:assert/strict';

import {
  lastServer,
  rotateOnce,
  rotationState,
  servingFromPoints,
  suggestedFirstServer,
} from '@/lib/rotation';
import type { LiveMatch, LivePoint, RotationBase } from '@/types';

// Index 0 = position 1 … index 5 = position 6.
const us = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
const them = ['1', '2', '3', '4', '5', '6'];

// --- clockwise: 2→1, 1→6, 6→5, 5→4, 4→3, 3→2
const once = rotateOnce(us);
assert.equal(once[0], 'P2', 'whoever was in 2 moves to 1 and serves');
assert.equal(once[5], 'P1', '1 moves to 6');
assert.equal(once[4], 'P6', '6 moves to 5');
assert.equal(once[3], 'P5', '5 moves to 4');
assert.equal(once[2], 'P4', '4 moves to 3');
assert.equal(once[1], 'P3', '3 moves to 2');
let six = us as (string | null)[];
for (let i = 0; i < 6; i++) six = rotateOnce(six);
assert.deepEqual(six, us, 'six rotations bring everyone back');
assert.deepEqual(rotateOnce([null, 'a', null, null, null, null]), ['a', null, null, null, null, null]);

// --- the side-out rule
let seq = 0;
const live = (teams: ('us' | 'them')[], extra: Partial<LiveMatch> = {}): LiveMatch => ({
  id: 'l', opponent: 'Rival', date: '2026-09-25', venue: 'home', bestOf: 5, startedAt: '',
  closedSets: 0, ...extra,
  points: teams.map((team) => ({ id: `p${seq++}`, team, setIndex: 0 }) as LivePoint),
});
const base = (serving: 'us' | 'them', over: Partial<RotationBase> = {}): RotationBase => ({
  setIndex: 0, afterPointId: null, afterCount: 0, serving, us, them, ...over,
});

// We serve and win: nobody rotates.
let s = rotationState(live(['us', 'us']), base('us'));
assert.equal(s.serving, 'us');
assert.deepEqual(s.rotations, { us: 0, them: 0 });
assert.deepEqual(s.us, us);

// They win while we serve: side-out, they rotate and serve.
s = rotationState(live(['them']), base('us'));
assert.equal(s.serving, 'them');
assert.deepEqual(s.rotations, { us: 0, them: 1 });
assert.equal(s.them[0], '2', "their player from 2 is now serving");
assert.deepEqual(s.us, us, 'the team losing the serve does not move');

// A full exchange: them (side-out) → them (hold) → us (side-out) → them (side-out).
s = rotationState(live(['them', 'them', 'us', 'them']), base('us'));
assert.deepEqual(s.rotations, { us: 1, them: 2 });
assert.equal(s.serving, 'them');
assert.equal(s.us[0], 'P2');
assert.equal(s.them[0], '3');

// Receiving first: our first point is a side-out, so we rotate before our first serve.
s = rotationState(live(['us']), base('them'));
assert.deepEqual(s.rotations, { us: 1, them: 0 });
assert.equal(s.us[0], 'P2');

// --- a base entered mid-set only replays the points after it
{
  const l = live(['us', 'them', 'them', 'us']);
  const [, second, third] = l.points;
  // Entered after the 2nd point: positions as they stood then, with them serving.
  s = rotationState(l, base('them', { afterPointId: second.id, afterCount: 2 }));
  assert.deepEqual(s.rotations, { us: 1, them: 0 }, 'only the 3rd (hold) and 4th (side-out) count');

  // If the point it was anchored to is later removed, it falls back to the count.
  const corrected = { ...l, points: l.points.filter((p) => p.id !== second.id) };
  s = rotationState(corrected, base('them', { afterPointId: second.id, afterCount: 2 }));
  assert.deepEqual(s.rotations, { us: 1, them: 0 }, 'replays from the 3rd remaining point');
  assert.ok(third);
}

// Points from other sets never count.
{
  const l = live(['them']);
  l.points.push({ id: 'x', team: 'them', setIndex: 1 });
  assert.deepEqual(rotationState(l, base('us')).rotations, { us: 0, them: 1 });
}

// --- who serves
assert.equal(servingFromPoints(live([]), 0), undefined, 'unknown before the first point');
assert.equal(servingFromPoints(live(['us', 'them']), 0), 'them', 'the last rally winner serves');

// Teams alternate the first serve each set.
const withBase = live([], { rotations: [base('us')] });
assert.equal(suggestedFirstServer(withBase, 1), 'them');
assert.equal(suggestedFirstServer(live([]), 1), undefined, 'unknown without the previous set');
assert.equal(
  suggestedFirstServer(live([], { rotations: [base('us', { afterPointId: 'p', afterCount: 3 })] }), 1),
  undefined,
  "a base entered mid-set doesn't say who served first",
);

// --- who served the last rally: a serve error belongs to them
{
  const withBase = (teams: ('us' | 'them')[], serving: 'us' | 'them') =>
    live(teams, { rotations: [base(serving)] });
  assert.equal(lastServer(withBase(['them'], 'us')), 'P1', 'we served the first rally and lost it');
  assert.equal(lastServer(withBase(['us', 'them'], 'us')), 'P1', 'still P1: serving never rotates');
  assert.equal(lastServer(withBase(['them'], 'them')), undefined, 'they served it');
  assert.equal(lastServer(withBase(['us', 'them'], 'them')), 'P2', 'won it back, rotated, P2 served');
  assert.equal(lastServer(live(['them'])), undefined, 'no positions, no server');
}

console.log('All rotation assertions passed.');
