// Serve and reception statistics (Data Volley's), the serve read from the
// reception, and grading from the keyboard. Every figure is worked out by hand.
import assert from 'node:assert/strict';

import { gradeByKey, receiverByNumber } from '@/lib/grade-keys';
import { DEFAULT_RULES } from '@/lib/inference';
import { ralliesOf } from '@/lib/rallies';
import { filterRallies, receptionStats, serveStats, serversAndReceivers } from '@/lib/skill-stats';
import type { LiveMatch, LivePoint, Player } from '@/types';

const pt = (n: number, team: 'us' | 'them', extra: Partial<LivePoint> = {}): LivePoint => ({
  id: `p${n}`, team, setIndex: 0, ...extra,
});
// Who serves each rally (S, O1, M1: ours; 2, 3, 4: theirs), and how it went.
const points: LivePoint[] = [
  pt(1, 'us', { kind: 'ace', playerId: 'S' }), //                         S serves: S#
  pt(2, 'us', { kind: 'kill', playerId: 'O2', serve: '+' }), //           S: S+
  pt(3, 'them', { cause: 'theirAttack', serve: '-' }), //                 S: S−, they win the serve back
  pt(4, 'us', { kind: 'kill', playerId: 'O2', reception: { evaluation: '#', playerId: 'O1' } }), // 2 serves; sideout
  pt(5, 'them', { cause: 'serveError', playerId: 'O1' }), //            O1: S=
  pt(6, 'them', { cause: 'theirAce', playerId: 'O2' }), //               3 serves: their ace, O2 R=
  pt(7, 'them', { cause: 'theirAttack', reception: { evaluation: '+', playerId: 'O2' } }),
  pt(8, 'us', { kind: 'opponentError', reception: { evaluation: '!', playerId: 'O1' } }), // sideout
  pt(9, 'us'), //                                                         M1 serves, ungraded
  pt(10, 'us', { kind: 'kill', playerId: 'O2', serve: '/' }), //         M1: S/
  pt(11, 'them'), //                                                      M1, ungraded; they win it back
  pt(12, 'them', { reception: { evaluation: '-', playerId: 'O1' } }), // 4 serves
  pt(13, 'them', { reception: { evaluation: '/', playerId: 'O2' } }),
  pt(14, 'us'), //                                                        4, reception ungraded; sideout
  pt(15, 'us', { kind: 'opponentError' }), //                             a penalty card: no rally
];
const live: LiveMatch = {
  id: 'l', opponent: 'Rival', date: '2026-11-30', venue: 'home', bestOf: 5, startedAt: '', closedSets: 0,
  points,
  rotations: [{
    setIndex: 0, afterPointId: null, afterCount: 0, serving: 'us',
    us: ['S', 'O1', 'M1', 'O2', 'OP', 'M2'], them: ['1', '2', '3', '4', '5', '6'],
  }],
  sanctions: [{
    id: 'card', team: 'them', kind: 'penalty', setIndex: 0, member: 'coach',
    afterPointId: 'p14', afterCount: 14, score: { us: 7, them: 7 }, pointId: 'p15',
  }],
};
const rallies = ralliesOf(live, new Set(['S']));
assert.deepEqual(rallies.at(-1)!.scoreAfter, { us: 8, them: 7 });
assert.deepEqual(
  rallies.map((r) => r.server ?? '·').join(' '),
  'S S S 2 O1 3 3 3 M1 M1 M1 4 4 4 ·',
);

// --- our serve: 7 serves (the card's point had none), 5 graded
const serve = serveStats(rallies);
assert.equal(serve.total, 7);
assert.equal(serve.graded, 5);
assert.deepEqual([serve.aces, serve.errors], [1, 1]);
assert.equal(serve.efficiency, 0, '(1 ace − 1 error) / 7');
assert.deepEqual(serve.distribution, { '#': 1, '+': 1, '!': 0, '-': 1, '/': 1, '=': 1 });
assert.equal(serve.breakpoints, 4, 'rallies 1, 2, 9 and 10');
assert.equal(serve.perBreakpoint, 7 / 4);

const bySetter = serveStats(rallies, 'us', 'S');
assert.deepEqual([bySetter.total, bySetter.aces, bySetter.breakpoints], [3, 1, 2]);
assert.equal(bySetter.efficiency, 1 / 3);
assert.equal(serveStats(rallies, 'us', 'O1').efficiency, -1, 'one serve, an error');
const m1 = serveStats(rallies, 'us', 'M1');
assert.deepEqual([m1.total, m1.graded, m1.efficiency, m1.perBreakpoint], [3, 1, 0, 3 / 2]);

// --- their serve, read from our receptions (see DEFAULT_RULES)
const theirs = serveStats(rallies, 'them');
assert.equal(theirs.total, 7);
assert.equal(theirs.graded, 6, 'all but rally 14, whose reception nobody graded');
assert.deepEqual(theirs.distribution, { '#': 1, '+': 1, '!': 1, '-': 2, '/': 1, '=': 0 });
assert.equal(theirs.efficiency, 1 / 7);
assert.equal(theirs.breakpoints, 4, 'rallies 6, 7, 12 and 13');
assert.equal(serveStats(rallies, 'them', '3').aces, 1, 'their #3 by jersey number');
assert.equal(
  rallies.filter((r) => r.actions.some((a) => a.team === 'them' && a.skill === 'S' && !a.inferred)).length,
  0,
  'every serve of theirs was inferred',
);

// The table can be tuned: a team that reads a perfect reception as a regular serve.
const tuned = ralliesOf(live, new Set(['S']), {
  serveFromReception: { ...DEFAULT_RULES.serveFromReception, '#': '!' },
});
assert.equal(serveStats(tuned, 'them').distribution['!'], 2);

// --- our reception: 6 graded, their ace among them
const reception = receptionStats(rallies);
assert.equal(reception.total, 6);
assert.equal(reception.errors, 1);
assert.deepEqual(reception.distribution, { '#': 1, '+': 1, '!': 1, '-': 1, '/': 1, '=': 1 });
assert.equal(reception.positivePct, 2 / 6, 'Pos%: # and +');
assert.equal(reception.perfectPct, 1 / 6, 'Exc%: # alone');
assert.equal(reception.average, (4 + 3 + 2 + 1 + 0.5 + 0) / 6);
assert.equal(reception.sideouts, 2, 'rallies 4 and 8 — not 14, whose reception was not graded');
assert.equal(reception.perSideout, 3);

const o1 = receptionStats(rallies, 'us', 'O1');
assert.deepEqual([o1.total, o1.errors, o1.sideouts], [3, 0, 2]);
assert.deepEqual([o1.positivePct, o1.perfectPct, o1.average, o1.perSideout], [1 / 3, 1 / 3, 7 / 3, 3 / 2]);
const o2 = receptionStats(rallies, 'us', 'O2');
assert.deepEqual([o2.total, o2.errors, o2.perfectPct, o2.sideouts, o2.perSideout], [3, 1, 0, 0, null]);
assert.equal(o2.average, 3.5 / 3);

// --- nothing to divide: null, never NaN
const none = receptionStats([]);
assert.deepEqual([none.total, none.positivePct, none.average, none.perSideout], [0, null, null, null]);
assert.deepEqual([serveStats([]).efficiency, serveStats([]).perBreakpoint], [null, null]);

// --- filters: set and rotation (our setter's position)
assert.deepEqual(
  rallies.map((r) => r.usSetterPosition).join(''),
  '111166665555554',
  'we rotate after rallies 4, 8 and 14',
);
assert.equal(serveStats(filterRallies(rallies, { rotation: 1 })).total, 3);
assert.equal(receptionStats(filterRallies(rallies, { rotation: 1 })).total, 1);
assert.equal(receptionStats(filterRallies(rallies, { rotation: 5 })).total, 2);
assert.equal(filterRallies(rallies, { setIndex: 1 }).length, 0);
assert.deepEqual([...serversAndReceivers(rallies)].sort(), ['M1', 'O1', 'O2', 'S']);

// --- grading from the keyboard
const upTo = (n: number): LiveMatch => ({ ...live, points: points.slice(0, n), sanctions: [] });
const roster: Player[] = ['S', 'O1', 'M1', 'O2', 'OP', 'M2', 'BENCH'].map((id, i) => ({
  id, categoryIds: ['c'], number: i + 1, name: id, positions: ['outside'], active: true, createdAt: '',
}));
// After rally 4 they had served: the keys grade our reception.
assert.deepEqual(gradeByKey(upTo(4), '!'), {
  type: 'reception', pointId: 'p4', reception: { evaluation: '!', playerId: 'O1' },
});
assert.deepEqual(gradeByKey(upTo(4), '#'), {
  type: 'reception', pointId: 'p4', reception: { evaluation: undefined, playerId: 'O1' },
}, 'the grade already given clears it');
assert.equal(gradeByKey(upTo(4), '='), null, 'a reception error is their ace, not a key');
assert.equal(gradeByKey(upTo(6), '+'), null, 'their ace already graded it');
assert.deepEqual(receiverByNumber(upTo(4), 4, roster), {
  type: 'reception', pointId: 'p4', reception: { evaluation: '#', playerId: 'O2' },
});
assert.equal(receiverByNumber(upTo(4), 7, roster), null, '#7 is on the bench');
// After rally 3 we had served: the keys grade our serve.
assert.deepEqual(gradeByKey(upTo(3), '+'), { type: 'serve', pointId: 'p3', evaluation: '+' });
assert.deepEqual(gradeByKey(upTo(3), '-'), { type: 'serve', pointId: 'p3', evaluation: undefined });
assert.equal(gradeByKey(upTo(3), '#'), null, 'an ace is the point’s to say');
assert.equal(gradeByKey(upTo(5), '+'), null, 'a serve error already graded it');
assert.equal(receiverByNumber(upTo(3), 2, roster), null, 'nothing to receive on our serve');
assert.equal(gradeByKey(upTo(3), 'x'), null);

console.log('All serve and reception assertions passed.');
