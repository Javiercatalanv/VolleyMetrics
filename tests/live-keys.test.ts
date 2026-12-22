// The desktop scoring keyboard: what each key does to the rally being described.
import assert from 'node:assert/strict';

import {
  CAUSE_KEYS, KIND_KEYS, commandForKey, commandForNumber, gradable, numberTarget, servedRally, withPlayer,
} from '@/lib/live-keys';
import type { LiveMatch, LivePoint, Player } from '@/types';

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
const players = ids.map((id, i): Player => ({
  id, number: i === 5 ? 14 : i + 1, name: id, positions: ['outside'], active: true, categoryIds: ['x'], createdAt: '',
}));
const point = (id: string, team: 'us' | 'them', extra: Partial<LivePoint> = {}): LivePoint => ({ id, team, setIndex: 0, ...extra });
const match = (points: LivePoint[], extra: Partial<LiveMatch> = {}): LiveMatch => ({
  id: 'l', opponent: 'R', date: '2026-12-22', venue: 'home', bestOf: 5, startedAt: '', points, closedSets: 0,
  rotations: [{ setIndex: 0, afterPointId: null, afterCount: 0, serving: 'us', us: ids, them: ids.map(() => null) }],
  ...extra,
});

// Scoring and taking back.
const p1 = point('p1', 'us');
const live = match([p1]);
assert.deepEqual(commandForKey(match([]), undefined, 'ArrowLeft'), { type: 'point', team: 'us' });
assert.deepEqual(commandForKey(live, p1, 'ArrowRight'), { type: 'point', team: 'them' });
assert.equal(commandForKey(match([]), undefined, 'Backspace'), null, 'nothing to take back');
assert.deepEqual(commandForKey(live, p1, 'Backspace'), { type: 'undo' });
const won = match(Array.from({ length: 25 }, (_, i) => point(`w${i}`, 'us')));
assert.equal(commandForKey(won, won.points[24], 'ArrowLeft'), null, 'a finished set takes no more points');

// Letters: how it was won. No letter repeats within a side.
assert.equal(new Set(Object.values(KIND_KEYS)).size, Object.keys(KIND_KEYS).length);
assert.equal(new Set(Object.values(CAUSE_KEYS)).size, Object.keys(CAUSE_KEYS).length);
assert.deepEqual(commandForKey(live, p1, 'r'), { type: 'classify', pointId: 'p1', details: { kind: 'kill', playerId: undefined } });
assert.deepEqual(
  commandForKey(live, p1, 'a'),
  { type: 'classify', pointId: 'p1', details: { kind: 'ace', playerId: 'a' } },
  'an ace belongs to whoever served',
);
const named = point('p1', 'us', { kind: 'kill', playerId: 'b' });
assert.deepEqual(
  commandForKey(match([named]), named, 'e'),
  { type: 'classify', pointId: 'p1', details: { kind: 'opponentError', playerId: undefined } },
);
const lost = point('p1', 'them');
assert.deepEqual(
  commandForKey(match([lost]), lost, 's'),
  { type: 'classify', pointId: 'p1', details: { cause: 'serveError', playerId: 'a' } },
);
assert.equal(commandForKey(live, p1, 'q'), null);
assert.equal(commandForKey(match([p1], { sanctions: [{ id: 's', team: 'them', kind: 'penalty', setIndex: 0, member: 'coach', score: { us: 0, them: 0 }, afterPointId: null, afterCount: 0, pointId: 'p1' }] }), p1, 'r'), null, 'a penalty point had no rally');

// Grades: our serve in the first rally, our reception once they serve.
assert.equal(servedRally(live, p1), 'us');
assert.equal(gradable(live, p1), 'serve');
assert.deepEqual(commandForKey(live, p1, '+'), { type: 'serve', pointId: 'p1', evaluation: '+' });
const graded = point('p1', 'us', { serve: '+' });
assert.deepEqual(commandForKey(match([graded]), graded, '+'), { type: 'serve', pointId: 'p1', evaluation: undefined }, 'again clears it');
const p2 = point('p2', 'us');
const sideout = match([lost, p2]);
assert.equal(gradable(sideout, p2), 'reception');
assert.deepEqual(commandForKey(sideout, p2, '#'), { type: 'reception', pointId: 'p2', evaluation: '#', playerId: undefined });
assert.equal(gradable(match([lost, p2], { rotations: [] }), p2), undefined, 'without positions nobody knows who served');

// Jersey numbers: the receiver, or the scorer once the point says how.
assert.equal(numberTarget(live, p1), 'point');
assert.equal(numberTarget(sideout, p2), 'receiver');
assert.equal(numberTarget(sideout, { ...p2, kind: 'kill' }), 'point');
assert.equal(numberTarget(sideout, { ...p2, kind: 'kill', playerId: 'b' }), 'receiver');
assert.deepEqual(
  commandForNumber(sideout, { ...p2, reception: { evaluation: '+' } }, 'receiver', 2, players),
  { type: 'reception', pointId: 'p2', evaluation: '+', playerId: 'b' },
  'naming the receiver keeps the grade',
);
assert.deepEqual(
  commandForNumber(live, p1, 'point', 14, players),
  { type: 'classify', pointId: 'p1', details: { kind: 'kill', playerId: 'f' } },
);
assert.equal(commandForNumber(live, p1, 'point', 99, players), null);
assert.equal(commandForNumber(match([named]), named, 'point', 2, players), null, 'typing the same number changes nothing');
assert.deepEqual(withPlayer(named, 'b'), { kind: 'kill', playerId: undefined }, 'clicking it again clears it');
assert.equal(withPlayer(point('x', 'them', { cause: 'theirAttack' }), 'b'), null, 'their attack is nobody’s error');
