// Derived statistics and number formatting.
import assert from 'node:assert/strict';

import { emptyStat, type Match, type Player } from '@/types';
import {
  aggregateByPlayer,
  hasSetStats,
  matchForSet,
  hittingPct,
  lostPoints,
  matchResult,
  pointSources,
  points,
  rankAggregates,
  receptionPct,
  setsLost,
  setsWon,
  teamRecord,
  teamTotals,
  totalErrors,
  LOSS_STATS,
  OUR_ERRORS,
  THEIR_PLAY,
  causeNamesPlayer,
  sumCauses,
  totalSources,
  unrecordedLost,
  unrecordedPoints,
  withAllStats,
} from '@/lib/stats';
import { LOSS_CAUSES } from '@/types';
import { formatEfficiency, formatSets, initials } from '@/lib/format';

const player = (id: string, number: number, name: string): Player => ({
  id, categoryIds: ['c1'], number, name, positions: ['outside'], active: true,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const p1 = player('p1', 7, 'Ana Rojas');
const p2 = player('p2', 12, 'Beto Díaz');

const match = (id: string, date: string, sets: [number, number][], stats: Match['stats']): Match => ({
  id, categoryId: 'c1', opponent: 'Rival', date, venue: 'home', sets: sets.map(([us, them]) => ({ us, them })),
  stats, createdAt: `${date}T12:00:00.000Z`,
});

const m1 = match('m1', '2026-03-01', [[25, 20], [25, 22], [23, 25], [25, 18]], [
  { ...emptyStat('p1'), kills: 14, attackErrors: 4, attackAttempts: 30, aces: 3, blocks: 2, digs: 9, receptions: 20, receptionErrors: 2 },
  { ...emptyStat('p2'), kills: 6, attackErrors: 2, attackAttempts: 15, aces: 1, serveErrors: 3, blocks: 4, assists: 31 },
]);
const m2 = match('m2', '2026-03-08', [[21, 25], [19, 25], [25, 23], [20, 25]], [
  { ...emptyStat('p1'), kills: 9, attackErrors: 6, attackAttempts: 28, aces: 0, blocks: 1, digs: 11 },
]);

// --- match outcome
assert.equal(setsWon(m1), 3);
assert.equal(setsLost(m1), 1);
assert.equal(matchResult(m1), 'win');
assert.equal(matchResult(m2), 'loss');

// --- season record
const record = teamRecord([m2, m1]);
assert.deepEqual(
  { wins: record.wins, losses: record.losses, setsWon: record.setsWon, setsLost: record.setsLost, played: record.played },
  { wins: 1, losses: 1, setsWon: 4, setsLost: 4, played: 2 },
);
assert.equal(record.winRate, 0.5);

// --- points = kills + aces + blocks
assert.equal(points(m1.stats[0]), 14 + 3 + 2);

// --- hitting efficiency (kills - errors) / attempts
assert.equal(hittingPct(m1.stats[0]), (14 - 4) / 30);
assert.equal(formatEfficiency((14 - 4) / 30), '.333');
assert.equal(hittingPct(emptyStat('x')), null, 'no attempts must not divide by zero');
assert.equal(formatEfficiency(null), '—');
assert.equal(formatEfficiency(-0.05), '-.050', 'negative efficiency is possible and must render');

// --- reception %
assert.equal(receptionPct(m1.stats[0]), (20 - 2) / 20);

// --- errors roll up across the three error columns
assert.equal(totalErrors(m1.stats[1]), 2 + 3 + 0);

// --- per-player aggregation across matches
const aggregates = aggregateByPlayer([m2, m1], [p1, p2]);
const ana = aggregates.find((a) => a.player.id === 'p1')!;
const beto = aggregates.find((a) => a.player.id === 'p2')!;
assert.equal(ana.matchesPlayed, 2);
assert.equal(beto.matchesPlayed, 1);
assert.equal(ana.totals.kills, 23);
assert.equal(ana.points, 23 + 3 + 3);
assert.equal(ana.totals.attackAttempts, 58);

// --- a player with no stat lines still appears, with zeroes
const ghost = aggregateByPlayer([], [p1])[0];
assert.equal(ghost.matchesPlayed, 0);
assert.equal(ghost.points, 0);

// --- ranking: points descending, errors ascending
assert.equal(rankAggregates(aggregates, 'points')[0].player.id, 'p1');
assert.equal(rankAggregates(aggregates, 'blocks')[0].player.id, 'p2');
assert.equal(rankAggregates(aggregates, 'errors')[0].player.id, 'p2', 'fewest errors ranks first');
assert.equal(rankAggregates(aggregates, 'points').length, 2, 'players who never played are excluded');

// --- team totals
assert.equal(teamTotals([m1, m2]).kills, 29);

// --- tips: soft attacks that score are attack points too
{
  const line = { ...emptyStat('p'), kills: 5, tips: 3, attackErrors: 2, attackAttempts: 20, aces: 1, blocks: 1 };
  assert.equal(points(line), 5 + 3 + 1 + 1, 'tips count as points');
  assert.equal(hittingPct(line), (5 + 3 - 2) / 20, 'and toward hitting efficiency, like any scoring attack');
  assert.equal(teamTotals([match('t', '2026-04-01', [[25, 20]], [line])]).tips, 3);
}

// --- block-outs ("usas"): off the block and out, an attack point like any other
{
  const line = { ...emptyStat('p'), kills: 5, tips: 2, blockOuts: 3, attackErrors: 2, attackAttempts: 20 };
  assert.equal(points(line), 5 + 2 + 3, 'a usa is a point');
  assert.equal(hittingPct(line), (5 + 2 + 3 - 2) / 20, 'and a scoring attack');
  const m = match('u', '2026-04-02', [[25, 20]], [line]);
  assert.equal(pointSources([m]).attack, 10, 'counted with the attack in where our points came from');
}

// Lines saved before tips existed get them as zero instead of breaking every sum.
{
  const { tips: _, ...old } = { ...emptyStat('p'), kills: 4 };
  const upgraded = withAllStats(old as never);
  assert.equal(upgraded.tips, 0);
  assert.equal(upgraded.kills, 4, 'what was there is kept');
}

// --- where the points came from: attack, block, serve, opponent errors (FIVB)
{
  const m = {
    ...match('s', '2026-05-01', [[25, 20], [25, 18]], [
      { ...emptyStat('p1'), kills: 12, tips: 4, aces: 3, blocks: 2 },
      { ...emptyStat('p2'), kills: 5, blocks: 3, serveErrors: 2 },
    ]),
    opponentErrors: 14,
  };
  assert.deepEqual(pointSources([m]), { attack: 21, block: 5, serve: 3, opponentErrors: 14 });
  assert.equal(totalSources(pointSources([m])), 43);
  assert.equal(unrecordedPoints(m), 50 - 43, 'the rest of the 50 points won were never credited');
  assert.equal(pointSources([m1]).opponentErrors, 0, 'absent means none recorded');
  assert.equal(unrecordedPoints({ ...m, opponentErrors: 40 }), 0, 'never negative, even if the numbers overshoot');
}

// --- the opponent's points: their play or our errors, every cause in exactly one group
assert.deepEqual([...THEIR_PLAY, ...OUR_ERRORS].sort(), [...LOSS_CAUSES].sort());
assert.equal(causeNamesPlayer('theirAttack'), false, 'their clean attack is nobody’s error');
assert.equal(causeNamesPlayer('rotationFault'), false, 'a rotation fault is the team’s');
assert.equal(causeNamesPlayer('theirAce'), true, 'an ace is our receiver’s fault');
assert.deepEqual(LOSS_STATS.theirBlock, ['attackErrors', 'attackAttempts']);
{
  const m = {
    ...match('l', '2026-05-02', [[25, 20], [22, 25]], [
      { ...emptyStat('p1'), attackErrors: 2, setErrors: 1, faults: 1, serveErrors: 1, receptionErrors: 3 },
    ]),
    pointsLost: { theirAttack: 12, theirAce: 3, serveError: 5, netTouch: 2 },
  };
  assert.equal(totalErrors(m.stats[0]), 2 + 1 + 3 + 1 + 1, 'set errors and faults are errors too');
  const lost = lostPoints([m, m1]);
  assert.equal(lost.theirAttack, 12);
  assert.equal(lost.invasion, 0, 'every cause is present, at zero if never seen');
  assert.equal(sumCauses(lost, THEIR_PLAY), 15);
  assert.equal(sumCauses(lost, OUR_ERRORS), 7);
  assert.equal(unrecordedLost(m), 45 - 22, 'their 45 points, 22 explained');
}

// --- formatting
assert.equal(formatSets(m1.sets), '25-20 · 25-22 · 23-25 · 25-18');
assert.equal(initials('Javier Catalán Vera'), 'JC');

// --- one set of a match
{
  const set = (stats: ReturnType<typeof emptyStat>[], opponentErrors?: number) => ({ stats, ...(opponentErrors ? { opponentErrors } : {}) });
  const s1 = { ...emptyStat('a'), kills: 2 };
  const s2 = { ...emptyStat('a'), kills: 1, aces: 1 };
  const live: Match = {
    id: 'm', categoryId: 'c', opponent: 'X', date: '2026-01-01', venue: 'home', createdAt: '',
    sets: [{ us: 25, them: 20 }, { us: 20, them: 25 }],
    stats: [{ ...emptyStat('a'), kills: 3, aces: 1 }],
    setStats: [set([s1], 1), set([s2])],
    sanctions: [{ team: 'them', kind: 'yellow', setIndex: 1, member: 'coach', score: { us: 3, them: 4 } } as never],
  };
  assert.equal(hasSetStats(live), true);
  const second = matchForSet(live, 1);
  assert.deepEqual(second.sets, [{ us: 20, them: 25 }]);
  assert.equal(points(second.stats[0]), 2, 'only that set’s figures');
  assert.equal(second.sanctions?.length, 1);
  assert.equal(matchForSet(live, 0).sanctions?.length, 0, 'cards belong to the set they were shown in');
  assert.equal(pointSources([matchForSet(live, 0)]).opponentErrors, 1);
  assert.equal(matchResult(matchForSet(live, 1)), 'loss', 'a set reads as a match of one set');
  assert.equal(hasSetStats({ ...live, setStats: undefined }), false, 'entered by hand: totals only');
  assert.equal(hasSetStats({ ...live, sets: [live.sets[0]], setStats: [set([s1])] }), false, 'one set: nothing to split');
  assert.equal(hasSetStats({ ...live, sets: [...live.sets, live.sets[0]] }), false, 'stale after the sets changed');
}

console.log('All stats + formatting assertions passed.');

// A perfect efficiency is a whole one, not four decimals.
{
  const { formatEfficiency } = await import('@/lib/format');
  assert.equal(formatEfficiency(1), '1.000');
  assert.equal(formatEfficiency(-1), '-1.000');
  assert.equal(formatEfficiency(0.2844), '.284');
  assert.equal(formatEfficiency(-0.05), '-.050');
  assert.equal(formatEfficiency(0), '.000');
}
