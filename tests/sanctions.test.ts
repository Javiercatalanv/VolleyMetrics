// Cards (FIVB Rules 16 and 21): the progressions, what each costs, and who has to go off.
import assert from 'node:assert/strict';

import { currentScore, toMatch } from '@/lib/live';
import { lineupNow, rotationState, servingFromPoints } from '@/lib/rotation';
import {
  nextDelay,
  recordOf,
  sanctionedOff,
  warningShown,
  withSanction,
  withoutSanction,
} from '@/lib/sanctions';
import { substitutionOptions } from '@/lib/substitutions';
import type { LiveMatch, LiveSanction, Player } from '@/types';

let seq = 0;
const id = () => `x${seq++}`;
const player = (pid: string, number: number): Player => ({
  id: pid, categoryIds: ['c'], number, name: pid, positions: ['outside'], active: true, createdAt: '',
});
const starters = [1, 2, 3, 4, 5, 6].map((n) => player(`s${n}`, n));
const bench = [7, 8].map((n) => player(`b${n - 6}`, n));

const start = (): LiveMatch => ({
  id: 'l', opponent: 'Rival', date: '2026-09-27', venue: 'home', bestOf: 5, startedAt: '',
  closedSets: 0, points: [],
  rotations: [{
    setIndex: 0, afterPointId: null, afterCount: 0, serving: 'us',
    us: starters.map((p) => p.id), them: [null, null, null, null, null, null],
    libero: 'L', liberoFor: ['s1'],
  }],
});
const card = (l: LiveMatch, input: Pick<LiveSanction, 'team' | 'kind' | 'member' | 'playerId' | 'number'>) => {
  const result = withSanction(l, input, id);
  assert.ok(result, `${input.kind} could be recorded`);
  return result.live;
};
const point = (l: LiveMatch, team: 'us' | 'them'): LiveMatch =>
  ({ ...l, points: [...l.points, { id: id(), team, setIndex: l.closedSets }] });

// --- delays: the team's first is a warning, every later one — by anyone — a penalty (16.2)
let live = start();
assert.equal(nextDelay(live, 'us'), 'delayWarning');
live = card(live, { team: 'us', kind: nextDelay(live, 'us'), member: 'team' });
assert.deepEqual(currentScore(live), { us: 0, them: 0 }, 'a warning costs nothing');
assert.equal(nextDelay(live, 'us'), 'delayPenalty');
assert.equal(nextDelay(live, 'them'), 'delayWarning', 'each team has its own count');

// --- a penalty is a point and the serve to the opponent (16.2.3, 21.3.1)
live = card(live, { team: 'us', kind: 'delayPenalty', member: 'team' });
assert.deepEqual(currentScore(live), { us: 0, them: 1 });
assert.equal(servingFromPoints(live, 0), 'them', 'they serve now');
assert.equal(
  rotationState(live, live.rotations![0]).rotations.them,
  1,
  'we were serving: they win it back and rotate, as with any rally',
);
assert.equal(live.points.at(-1)?.cause, 'sanction', 'their point comes from our sanction');

// Theirs is ours: a point from an opponent error.
live = card(live, { team: 'them', kind: 'penalty', member: 'coach' });
assert.deepEqual(currentScore(live), { us: 1, them: 1 });
assert.equal(live.points.at(-1)?.kind, 'opponentError');

// Taking a card back takes its point back.
const penalty = live.sanctions!.at(-1)!;
assert.deepEqual(currentScore(withoutSanction(live, penalty.id)), { us: 0, them: 1 });

// --- the yellow for misconduct: once per team in the match (21.1, casebook 6.7)
assert.equal(warningShown(live, 'us'), false, 'a delay warning is not the misconduct yellow');
live = card(live, { team: 'us', kind: 'warning', member: 'player', playerId: 's2' });
assert.equal(warningShown(live, 'us'), true);
assert.equal(warningShown(live, 'them'), false);

// Sanctions are individual and grow with each offence (21.4): each member's record.
live = card(live, { team: 'us', kind: 'penalty', member: 'player', playerId: 's2' });
assert.deepEqual(
  recordOf(live, 'us', { member: 'player', playerId: 's2' }).map((s) => s.kind),
  ['warning', 'penalty'],
);
assert.equal(recordOf(live, 'us', { member: 'player', playerId: 's3' }).length, 0);
assert.equal(recordOf(live, 'us', { member: 'team' }).length, 0, 'delays are nobody’s record');

// --- expulsion: out for the rest of the set; disqualification: for the match (21.3.2, 21.3.3)
live = card(live, { team: 'us', kind: 'expulsion', member: 'player', playerId: 's3' });
live = card(live, { team: 'us', kind: 'disqualification', member: 'player', playerId: 's4' });
assert.deepEqual([...sanctionedOff(live)].sort(), ['s3', 's4']);
assert.deepEqual([...sanctionedOff(live, 1)], ['s4'], 'next set: the expelled player is back');

// Still on court, so they must be substituted now — and a sent-off player can't come on.
assert.ok(lineupNow(live)!.includes('s3'));
const options = substitutionOptions(live, 's3', [...bench, player('s4', 4)], true);
assert.deepEqual(
  options.candidates.find((c) => c.player.id === 's4')!.verdict,
  { ok: false, reason: 'sanctioned' },
);
assert.deepEqual(
  options.candidates.filter((c) => c.verdict.ok).map((c) => c.player.id),
  ['b1', 'b2'],
  'a legal substitution is available: no need for an exceptional one',
);

// --- a Libero sent off plays no more: whoever they stood in for stays on
{
  let l = point(point(start(), 'us'), 'them'); // we lose the serve: the Libero comes on for s1
  assert.equal(rotationState(l, l.rotations![0]).libero?.playerId, 'L');
  l = card(l, { team: 'us', kind: 'expulsion', member: 'player', playerId: 'L' });
  assert.equal(rotationState(l, l.rotations![0]).libero, undefined);
}

// --- only while the set is being played; between sets, it waits for the next (21.5)
{
  let l = start();
  for (let i = 0; i < 25; i += 1) l = point(l, 'us');
  assert.equal(withSanction(l, { team: 'them', kind: 'penalty', member: 'coach' }, id), null);
  l = { ...l, closedSets: 1 };
  assert.ok(withSanction(l, { team: 'them', kind: 'penalty', member: 'coach' }, id), 'fine once closed');
}

// --- saved with the match, with the points they gave
{
  const saved = toMatch(live);
  assert.equal(saved.sanctions?.length, live.sanctions!.length);
  assert.deepEqual(saved.sanctions![0], {
    team: 'us', kind: 'delayWarning', setIndex: 0, member: 'team', score: { us: 0, them: 0 },
  });
  assert.equal(saved.pointsLost?.sanction, 2, 'our delay penalty and our player’s penalty');
  assert.equal(saved.opponentErrors, 1, 'their coach’s penalty');
}

console.log('All sanction assertions passed.');
