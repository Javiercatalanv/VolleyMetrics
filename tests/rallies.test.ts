// Rallies: the rally view replayed from a log, the touches read from the
// point-by-point record, and logs travelling in files and storage.
import assert from 'node:assert/strict';

import { toMatch } from '@/lib/live';
import { logPlayerIds, mapLogPlayers, rallyActions, ralliesOf, rallyLogOf, upgradeLog } from '@/lib/rallies';
import {
  BACKUP_FORMAT,
  RALLY_LOG_VERSION,
  decodeRallyLog,
  encodeRallyLog,
  matchBundle,
  mergeClub,
  parseBackup,
  toBackup,
  validRallyLog,
} from '@/lib/transfer';
import type { ClubData } from '@/lib/categories';
import type { Action, LiveMatch, LivePoint, Player } from '@/types';

// --- a synthetic set: 25-21, rotation entered, Libero on for the middles ----
// Index 0 = position 1. Our setter S starts in 1; the Libero L replaces M1 and M2 in the back row.
const usStart = ['S', 'O1', 'M1', 'O2', 'OP', 'M2'];
const themStart = ['1', '2', '3', '4', '5', '6'];
const at = (n: number) => `2026-11-30T18:${String(n).padStart(2, '0')}:00.000Z`;
const pt = (n: number, team: 'us' | 'them', extra: Partial<LivePoint> = {}): LivePoint => ({
  id: `p${n}`, team, setIndex: 0, at: at(n), ...extra,
});
const stored: Action[] = [
  { id: 'a1', team: 'us', playerId: 'O1', skill: 'R', evaluation: '#' },
  { id: 'a2', team: 'us', playerId: 'S', skill: 'E', evaluation: '+', target: 'M1' },
  { id: 'a3', team: 'us', playerId: 'M1', skill: 'A', evaluation: '#', attackCombo: 'X1' },
];
const opening: LivePoint[] = [
  pt(1, 'us', { kind: 'ace', playerId: 'S' }), // we serve: breakpoint
  pt(2, 'them', { cause: 'theirAttack' }), // sideout for them
  pt(3, 'us', { kind: 'kill', playerId: 'O2', reception: { evaluation: '+', playerId: 'O1' } }), // sideout, we rotate
  pt(4, 'them', { cause: 'serveError', playerId: 'O1' }),
  pt(5, 'them', { cause: 'theirAce', playerId: 'L' }), // breakpoint for them
  pt(6, 'us', { kind: 'opponentError' }), // sideout, we rotate
  pt(7, 'us', { kind: 'opponentError' }), // a penalty card: no rally played
  pt(8, 'them', { cause: 'theirBlock', playerId: 'O2' }),
  pt(9, 'us', { kind: 'kill', playerId: 'M1', actions: stored }), // touch by touch
];
// Then the set runs on to 25-21 with points nobody explained.
const rest: LivePoint[] = [];
let us = 5;
let them = 4;
for (let n = 10; us < 25 || them < 21; n += 1) {
  const team = them < 21 && (n % 3 === 0 || us >= 25) ? 'them' : 'us';
  if (team === 'us') us += 1;
  else them += 1;
  rest.push(pt(n, team));
}
const live: LiveMatch = {
  id: 'live-1', categoryId: 'c1', opponent: 'Rival', date: '2026-11-30', venue: 'home', bestOf: 5,
  startedAt: at(0), closedSets: 1,
  points: [...opening, ...rest],
  rotations: [{
    setIndex: 0, afterPointId: null, afterCount: 0, serving: 'us', us: usStart, them: themStart,
    libero: 'L', liberoFor: ['M1', 'M2'],
  }],
  sanctions: [{
    id: 'card', team: 'them', kind: 'penalty', setIndex: 0, member: 'coach',
    afterPointId: 'p6', afterCount: 6, score: { us: 3, them: 3 }, pointId: 'p7',
  }],
};

const rallies = ralliesOf(live, new Set(['S']));
const [r1, r2, r3, r4, r5, r6, r7, r8, r9, r10] = rallies;

// --- numbering, score, server, sideout / breakpoint
assert.equal(rallies.length, 46);
assert.deepEqual(rallies.map((r) => r.number), Array.from({ length: 46 }, (_, i) => i + 1));
assert.deepEqual(rallies[45].scoreAfter, { us: 25, them: 21 }, 'the set ends 25-21');
assert.deepEqual([r3.scoreBefore, r3.scoreAfter], [{ us: 1, them: 1 }, { us: 2, them: 1 }]);
assert.deepEqual(
  [r1, r2, r3, r4, r5, r6].map((r) => [r.serving, r.pointPhase]),
  [['us', 'breakpoint'], ['us', 'sideout'], ['them', 'sideout'], ['us', 'sideout'], ['them', 'breakpoint'], ['them', 'sideout']],
);
for (let i = 1; i < rallies.length; i += 1) {
  assert.equal(rallies[i].serving, rallies[i - 1].winner, 'the winner of a rally serves the next');
}
assert.equal(r7.penalty, true, 'the card gave the point');
assert.equal(rallies.filter((r) => r.penalty).length, 1);
assert.equal(r1.at, at(1));

// --- rotation: the setter's position is the rotation; the Libero stands in the back row
assert.deepEqual(
  [r1, r3, r4, r6, r7, r9, r10].map((r) => r.usSetterPosition),
  [1, 1, 6, 6, 5, 5, 4],
  'we rotate only on winning back the serve',
);
assert.deepEqual(r1.usLineup, ['S', 'O1', 'M1', 'O2', 'OP', 'L'], 'L on for M2 in position 6');
assert.deepEqual(r4.usLineup, ['O1', 'M1', 'O2', 'OP', 'L', 'S'], 'L still on for M2, now in 5');
assert.deepEqual(r3.themLineup, ['2', '3', '4', '5', '6', '1'], 'they rotated winning the serve back');

// --- touches read from the point-by-point record
const touches = (r: (typeof rallies)[number]) =>
  r.actions.map((a) => [a.sequence, a.team, a.playerId ?? a.number, a.skill, a.evaluation, a.hitType]);
assert.deepEqual(touches(r1), [[1, 'us', 'S', 'S', '#', undefined]], 'ace');
assert.deepEqual(touches(r2), [[1, 'them', undefined, 'A', '#', undefined]], 'their kill');
assert.deepEqual(
  touches(r3),
  [[1, 'them', '2', 'S', '-', undefined], [2, 'us', 'O1', 'R', '+', undefined], [3, 'us', 'O2', 'A', '#', 'H']],
  'their serve (read from the reception), the reception, then the kill',
);
assert.equal(r3.actions[0].inferred, true, 'their serve was inferred');
assert.equal(r3.actions[1].inferred, undefined, 'the reception was recorded');
assert.deepEqual(touches(r4), [[1, 'us', 'O1', 'S', '=', undefined]], 'serve error');
assert.deepEqual(
  touches(r5),
  [[1, 'them', '3', 'S', '#', undefined], [2, 'us', 'L', 'R', '=', undefined]],
  'their ace is our reception error',
);
assert.deepEqual(
  [r1, r2, r3, r4, r5].map((r) => r.server),
  ['S', 'S', '2', 'O1', '3'],
  'whoever stood in position 1',
);
assert.equal(r7.server, undefined, "a card's point had no serve");
assert.deepEqual([r6.actions, r7.actions], [[], []], 'their errors are no touch of ours');
assert.deepEqual(touches(r8), [[1, 'us', 'O2', 'A', '/', undefined]], 'blocked');
assert.deepEqual(
  r9.actions.map((a) => [a.sequence, a.id, a.skill]),
  [[1, 'a1', 'R'], [2, 'a2', 'E'], [3, 'a3', 'A']],
  'touches entered one by one are the record',
);
assert.equal(r9.actions[2].attackCombo, 'X1');
assert.equal(r1.actions[0].at, at(1), 'a touch read from the point carries its time');
assert.deepEqual(
  rallyActions({ id: 'x', team: 'us', setIndex: 0, kind: 'tip', playerId: 'O2' }).map((a) => a.hitType),
  ['T'],
);
assert.deepEqual(
  rallyActions({
    id: 'x', team: 'them', setIndex: 0, cause: 'theirAce', playerId: 'O1',
    reception: { evaluation: '-', playerId: 'O1' },
  }).map((a) => [a.team, a.skill, a.evaluation]),
  [['them', 'S', '#'], ['us', 'R', '=']],
  'an ace counts its reception once',
);
assert.deepEqual(
  rallyActions({ id: 'x', team: 'them', setIndex: 0, reception: { evaluation: '-', playerId: 'OP' }, cause: 'netTouch' })
    .map((a) => [a.team, a.skill, a.evaluation, a.inferred]),
  [['them', 'S', '+', true], ['us', 'R', '-', undefined]],
  'a negative reception: their serve was positive',
);

// --- a match saved before rallies were kept: no times, no touches, no positions
const legacy = {
  id: 'old', opponent: 'Rival', date: '2026-03-01', venue: 'away', bestOf: 3,
  startedAt: '2026-03-01T10:00:00.000Z', closedSets: 0,
  points: [
    { id: 'o1', team: 'them', setIndex: 0, cause: 'theirAce', playerId: 'O1' },
    { id: 'o2', team: 'us', setIndex: 0, kind: 'block', playerId: 'M1', reception: { grade: 'perfect', playerId: 'O1' } },
    { id: 'o3', team: 'them', setIndex: 0, reception: { grade: 'negative', playerId: 'O2' } },
    { id: 'o4', team: 'them', setIndex: 0, reception: { grade: 'bogus' } },
  ],
} as unknown as LiveMatch;
// Saved before the six-code scale: perfect → #, positive → +, negative → −.
const upgraded = upgradeLog(legacy);
assert.deepEqual(
  upgraded.points.map((p) => p.reception),
  [undefined, { evaluation: '#', playerId: 'O1' }, { evaluation: '-', playerId: 'O2' }, undefined],
);
assert.deepEqual(upgradeLog(upgraded), upgraded, 'upgrading twice changes nothing');
const old = ralliesOf(upgraded).slice(0, 2);
assert.deepEqual(old.map((r) => [r.serving, r.pointPhase, r.usLineup, r.at]), [
  [undefined, undefined, undefined, undefined],
  ['them', 'sideout', undefined, undefined],
]);
assert.deepEqual(
  old[1].actions.map((a) => [a.skill, a.evaluation, a.at]),
  [['S', '-', undefined], ['R', '#', undefined], ['B', '#', undefined]],
);
assert.deepEqual(toMatch(upgraded).stats.map((s) => s.playerId).sort(), ['M1', 'O1', 'O2'], 'its totals still save');
assert.equal(toMatch(upgraded).stats.find((s) => s.playerId === 'O2')!.receptionNegative, 1);
// A log saved by the previous version, and a backup from before the scale, read on it.
assert.deepEqual(
  decodeRallyLog(JSON.stringify({ version: 1, log: rallyLogOf(legacy) }))!.points[1].reception,
  { evaluation: '#', playerId: 'O1' },
);

// --- the log a finished match keeps
const log = rallyLogOf(live);
assert.deepEqual(Object.keys(log).sort(), ['bestOf', 'closedSets', 'points', 'rotations', 'sanctions']);
assert.deepEqual(ralliesOf(log, new Set(['S'])), rallies, 'replays the same without the match details');
assert.deepEqual(
  [...logPlayerIds(log)].sort(),
  ['L', 'M1', 'M2', 'O1', 'O2', 'OP', 'S'],
);

// --- saved on the device
assert.deepEqual(decodeRallyLog(encodeRallyLog(log)), log);
assert.equal(decodeRallyLog(null), null);
assert.equal(decodeRallyLog('{oops'), null);
assert.equal(decodeRallyLog(JSON.stringify({ version: RALLY_LOG_VERSION + 1, log })), null, 'from a newer app');
assert.equal(validRallyLog({ ...log, points: [...log.points, { id: 'bad', team: 'both', setIndex: 0 }] }), null);
assert.equal(
  validRallyLog({ ...log, points: [{ ...log.points[0], actions: [{ id: 'z', team: 'us', skill: 'Z', evaluation: '#' }] }] }),
  null,
  'an unknown skill',
);
assert.equal(validRallyLog({ ...log, bestOf: 4 }), null);

// --- in files: a shared match brings its log and everyone in it
const player = (id: string, number: number): Player => ({
  id, categoryIds: ['c1'], number, name: id, positions: ['outside'], active: true, createdAt: '2026-01-01',
});
const roster = ['S', 'O1', 'M1', 'O2', 'OP', 'M2', 'L', 'BENCH'].map((id, i) => player(id, i + 1));
const sender: ClubData = {
  categories: [{ id: 'c1', name: 'Sub18', createdAt: '2026-01-01' }],
  players: roster,
  matches: [{ ...toMatch(live), id: 'm1', categoryId: 'c1', createdAt: '2026-11-30' }],
  videos: [],
  assessments: [],
};
const bundle = matchBundle(sender, 'm1', log)!;
assert.deepEqual(
  bundle.players.map((p) => p.id).sort(),
  ['L', 'M1', 'M2', 'O1', 'O2', 'OP', 'S'],
  'M2 and the Libero scored nothing, but stood on court',
);
assert.deepEqual(bundle.rallyLogs, { m1: log });
assert.equal(matchBundle(sender, 'm1')!.rallyLogs, undefined, 'a match without a log');

const read = parseBackup(JSON.stringify(toBackup(bundle)), () => sender.categories[0]);
assert.deepEqual(read.rallyLogs, { m1: log }, 'round trip');
const broken = { ...toBackup(bundle), rallyLogs: { m1: { ...log, bestOf: 7 }, ghost: log } };
const partly = parseBackup(JSON.stringify(broken), () => sender.categories[0]);
assert.equal(partly.rallyLogs, undefined, 'a broken log is left behind, and one of no match too');
assert.equal(partly.matches.length, 1, 'the match still imports');

// A file from before logs (version 8) imports as it always did.
const v8 = { format: BACKUP_FORMAT, version: 8, exportedAt: '', ...sender };
assert.deepEqual(
  parseBackup(JSON.stringify(v8), () => sender.categories[0]).matches,
  JSON.parse(JSON.stringify(sender.matches)),
);

// --- merged into another phone, where the same people have other ids
const receiver: ClubData = {
  categories: [{ id: 'mine', name: 'Sub18', createdAt: '2026-01-01' }],
  players: roster.map((p) => ({ ...p, id: `x-${p.id}`, categoryIds: ['mine'] })),
  matches: [],
  videos: [],
  assessments: [],
};
const merged = mergeClub(receiver, read);
const moved = merged.rallyLogs.m1;
assert.deepEqual(Object.keys(merged.rallyLogs), ['m1']);
assert.deepEqual(moved.rotations![0].us, usStart.map((id) => `x-${id}`));
assert.equal(moved.rotations![0].libero, 'x-L');
assert.deepEqual(moved.points[0].playerId, 'x-S');
assert.deepEqual(moved.points[8].actions!.map((a) => [a.playerId, a.target]), [['x-O1', undefined], ['x-S', 'x-M1'], ['x-M1', undefined]]);
assert.deepEqual(
  ralliesOf(moved, new Set(['x-S'])).map((r) => r.usSetterPosition),
  rallies.map((r) => r.usSetterPosition),
  'the same match, replayed with their ids',
);
assert.deepEqual(mergeClub(merged.data, read).rallyLogs, {}, 'importing twice adds nothing');
assert.deepEqual(mapLogPlayers(log, () => undefined), log, 'unknown ids stay');

console.log('All rally assertions passed.');
