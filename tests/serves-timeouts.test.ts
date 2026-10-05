// Serves counted from the rotation, timeout allowance, and a player's game log.
import assert from 'node:assert/strict';

import { TIMEOUTS_PER_SET, timeoutsUsed, toMatch } from '@/lib/live';
import { currentServer, serveCredits } from '@/lib/rotation';
import { aceRate, gameLog, matchForSet, seasonOf, servePct } from '@/lib/stats';
import { emptyStat, type LiveMatch, type LivePoint, type Match } from '@/types';

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
let seq = 0;
const point = (team: 'us' | 'them', extra: Partial<LivePoint> = {}): LivePoint => ({
  id: `p${seq++}`,
  team,
  setIndex: 0,
  ...extra,
});

const live = (points: LivePoint[], serving: 'us' | 'them' = 'us'): LiveMatch => ({
  id: 'l1',
  opponent: 'Rival',
  date: '2026-09-23',
  venue: 'home',
  bestOf: 5,
  startedAt: '2026-09-23T18:00:00.000Z',
  points,
  closedSets: 0,
  rotations: [
    {
      setIndex: 0,
      afterPointId: null,
      afterCount: 0,
      serving,
      us: ids,
      them: ['1', '2', '3', '4', '5', '6'],
    },
  ],
});

// --- serves: whoever stands in position 1 as a rally we serve begins
const rally = [
  point('us'), // a serves, we win: nobody rotates
  point('us'), // a serves again
  point('them'), // a serves, they win and take the serve
  point('them'), // they serve and win
  point('us'), // they serve, we win: side out, we rotate and b is in position 1
  point('us'), // b serves
];
const m = live(rally);
const credits = serveCredits(m);
assert.equal(credits.get(rally[0].id), 'a');
assert.equal(credits.get(rally[1].id), 'a');
assert.equal(credits.get(rally[2].id), 'a', 'a serve that loses the rally is still a serve');
assert.equal(credits.has(rally[3].id), false, 'their serve is not ours');
assert.equal(credits.has(rally[4].id), false);
assert.equal(credits.get(rally[5].id), 'b', 'after a side out the next server stands in position 1');
assert.equal(credits.size, 4);

const saved = toMatch(m);
const serves = (id: string) => saved.stats.find((s) => s.playerId === id)?.serves;
assert.equal(serves('a'), 3);
assert.equal(serves('b'), 1);

// Per-set stats carry the same serves, and the set views add up to the match.
assert.equal(saved.setStats?.[0].stats.find((s) => s.playerId === 'a')?.serves, 3);

// Without positions nothing is guessed.
assert.equal(serveCredits({ ...m, rotations: undefined }).size, 0);

// Who serves now: us, after we won the last rally.
assert.equal(currentServer(m), 'b');
assert.equal(currentServer(live([point('them')], 'us')), undefined, 'they serve now');

// --- serve rates
const line = { ...emptyStat('a'), serves: 20, serveErrors: 3, aces: 2 };
assert.equal(servePct(line), 17 / 20);
assert.equal(aceRate(line), 0.1);
assert.equal(servePct(emptyStat('a')), null, 'nothing counted, nothing to divide');
assert.equal(servePct({ ...emptyStat('a'), serveErrors: 2 }), null, 'old matches without serves');

// --- timeouts: two per team per set
const t0 = (team: 'us' | 'them', setIndex: number) => ({
  id: `t${seq++}`,
  team,
  setIndex,
  score: { us: 3, them: 5 },
});
const tm = {
  ...m,
  timeouts: [t0('us', 0), t0('us', 0), t0('them', 0), t0('us', 1)],
};
assert.equal(TIMEOUTS_PER_SET, 2);
assert.equal(timeoutsUsed(tm, 'us', 0), 2);
assert.equal(timeoutsUsed(tm, 'them', 0), 1);
assert.equal(timeoutsUsed(tm, 'us', 1), 1, 'each set starts with a fresh allowance');
assert.equal(timeoutsUsed(m, 'us', 0), 0);

const savedWithTimeouts = toMatch(tm);
assert.equal(savedWithTimeouts.timeouts?.length, 4);
assert.deepEqual(savedWithTimeouts.timeouts?.[0], { team: 'us', setIndex: 0, score: { us: 3, them: 5 } });
assert.equal('id' in savedWithTimeouts.timeouts![0], false, 'live ids are not saved');
assert.equal(toMatch(m).timeouts, undefined, 'none called, none saved');

const asMatch = (extra: Partial<Match>): Match => ({
  id: 'm',
  categoryId: 'c',
  opponent: 'Rival',
  date: '2026-09-23',
  venue: 'home',
  sets: [{ us: 25, them: 20 }, { us: 25, them: 22 }],
  stats: [],
  createdAt: '',
  ...extra,
});
const setView = matchForSet(asMatch({ timeouts: savedWithTimeouts.timeouts }), 1);
assert.equal(setView.timeouts?.length, 1, 'a set view shows only that set\'s timeouts');

// --- game log: a player's matches, oldest first, with their line in each
const lineFor = (id: string, kills: number) => ({ ...emptyStat(id), kills, serves: 10 });
const matches = [
  asMatch({ id: 'late', date: '2026-10-05', stats: [lineFor('a', 4), lineFor('b', 9)] }),
  asMatch({ id: 'none', date: '2026-10-01', stats: [lineFor('b', 2)] }),
  asMatch({ id: 'early', date: '2026-09-20', stats: [lineFor('a', 6)] }),
];
const log = gameLog(matches, 'a');
assert.deepEqual(log.map((e) => e.match.id), ['early', 'late'], 'only matches they played, oldest first');
assert.equal(log[1].stat.kills, 4);

const season = seasonOf(log);
assert.equal(season.matchesPlayed, 2);
assert.equal(season.totals.kills, 10);
assert.equal(season.totals.serves, 20);
assert.deepEqual(gameLog(matches, 'nobody'), []);

// A stat line saved before serves existed reads as zero, not undefined.
const old = asMatch({ id: 'old', stats: [{ playerId: 'a', kills: 3 } as never] });
assert.equal(gameLog([old], 'a')[0].stat.serves, 0);

console.log('serves-timeouts ok');
