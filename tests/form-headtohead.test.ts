// Recent form, head-to-head records and the per-match trend figures.
import assert from 'node:assert/strict';

import { headToHead, teamForm, trendValue } from '@/lib/stats';
import { emptyStat, type Match } from '@/types';

let n = 0;
const match = (date: string, opponent: string, sets: [number, number][]): Match => ({
  id: `m${n++}`,
  categoryId: 'c',
  opponent,
  date,
  venue: 'home',
  sets: sets.map(([us, them]) => ({ us, them })),
  stats: [],
  createdAt: `${date}T10:00:00.000Z`,
});

const win = (date: string, opponent = 'Rival') => match(date, opponent, [[25, 20], [25, 18], [25, 22]]);
const loss = (date: string, opponent = 'Rival') => match(date, opponent, [[20, 25], [18, 25], [22, 25]]);

// --- form: newest first, however the list is ordered
assert.deepEqual(teamForm([]), { results: [], streak: null });

const season = [
  loss('2026-09-01'),
  win('2026-09-08'),
  win('2026-09-15'),
  win('2026-09-22'),
  loss('2026-09-29'),
  win('2026-10-06'),
  win('2026-10-13'),
];
const form = teamForm([...season].reverse());
assert.deepEqual(form.results, ['win', 'win', 'loss', 'win', 'win'], 'the last five, newest first');
assert.deepEqual(form.streak, { result: 'win', length: 2 }, 'the run ends at the loss on 09-29');
assert.equal(teamForm(season, 3).results.length, 3);
assert.deepEqual(teamForm([win('2026-10-01')]).streak, { result: 'win', length: 1 });

// --- head to head: spelling and spacing don't split an opponent
const h2h = headToHead([
  win('2026-09-01', 'Rival'),
  loss('2026-09-10', 'rival '),
  win('2026-09-20', 'Other  Club'),
  win('2026-10-01', 'RIVAL'),
]);
assert.equal(h2h.length, 2);
assert.equal(h2h[0].opponent, 'RIVAL', 'most played first, named as last written');
assert.deepEqual(
  [h2h[0].played, h2h[0].wins, h2h[0].losses, h2h[0].setsWon, h2h[0].setsLost],
  [3, 2, 1, 6, 3],
);
assert.equal(h2h[0].pointsFor, 25 + 25 + 25 + 20 + 18 + 22 + 25 + 25 + 25);
assert.equal(h2h[0].lastDate, '2026-10-01');
assert.equal(h2h[1].opponent, 'Other  Club', 'the name is trimmed, not rewritten');
assert.deepEqual(headToHead([]), []);

// --- trend values: percentages on 0-100, null when nothing to divide
const line = { ...emptyStat('a'), kills: 8, attackAttempts: 20, attackErrors: 2, serves: 10, serveErrors: 1, aces: 2 };
assert.equal(trendValue([line], 'points'), 10);
assert.equal(trendValue([line], 'hittingPct'), 30, '(8 - 2) / 20');
assert.equal(trendValue([line], 'servePct'), 90);
assert.equal(trendValue([line], 'errors'), 3);
assert.equal(trendValue([emptyStat('a')], 'hittingPct'), null);
assert.equal(trendValue([emptyStat('a')], 'servePct'), null);
assert.equal(trendValue([line, { ...line, playerId: 'b' }], 'points'), 20, 'lines are summed');
assert.equal(trendValue([{ playerId: 'a', kills: 3 } as never], 'servePct'), null, 'old lines lack serves');

console.log('form-headtohead ok');
