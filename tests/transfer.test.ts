// Sharing: exporting one match, reading shared files, and merging them in.
import assert from 'node:assert/strict';

import type { ClubData } from '@/lib/categories';
import {
  BackupError,
  addedNothing,
  matchBundle,
  mergeClub,
  parseBackup,
  toBackup,
} from '@/lib/transfer';
import { emptyStat, type Category, type Match, type Player } from '@/types';

const cat = (id: string, name: string): Category => ({ id, name, createdAt: '2026-01-01' });
const player = (id: string, number: number, name: string, categoryIds: string[]): Player => ({
  id, categoryIds, number, name, positions: ['outside'], active: true, createdAt: '2026-01-01',
});
const match = (id: string, categoryId: string, playerIds: string[]): Match => ({
  id, categoryId, opponent: 'Rival', date: '2026-02-01', venue: 'home', sets: [{ us: 25, them: 20 }],
  stats: playerIds.map(emptyStat), createdAt: '2026-02-01',
});
const starter = () => cat('starter', 'My team');

// --- the sender's club
const sender: ClubData = {
  categories: [cat('s18', 'Sub18'), cat('s20', 'Sub20')],
  players: [
    player('ana', 7, 'Ana Díaz', ['s18', 's20']),
    player('beto', 9, 'Beto Ruiz', ['s18']),
    player('caro', 4, 'Caro Paz', ['s18']), // on the roster, but didn't play m1
  ],
  matches: [match('m1', 's18', ['ana', 'beto']), match('m2', 's20', ['ana'])],
  videos: [{ id: 'v1', categoryId: 's18', youtubeId: 'dQw4w9WgXcQ', createdAt: '2026-02-01' }],
  assessments: [{ id: 'a1', playerId: 'ana', date: '2026-02-01', values: { weight: 60 }, createdAt: '2026-02-01' }],
};

// --- one match travels with its category and the players in it, nothing else
const bundle = matchBundle(sender, 'm1')!;
assert.deepEqual(bundle.categories.map((c) => c.id), ['s18']);
assert.deepEqual(bundle.players.map((p) => p.id), ['ana', 'beto'], 'only who played');
assert.deepEqual(bundle.players[0].categoryIds, ['s18'], "the sender's other rosters stay behind");
assert.deepEqual(bundle.matches.map((m) => m.id), ['m1']);
assert.deepEqual([bundle.videos, bundle.assessments], [[], []]);
assert.equal(matchBundle(sender, 'nope'), null);

// --- reading files
const roundTrip = parseBackup(JSON.stringify(toBackup(bundle)), starter);
assert.deepEqual(roundTrip.matches, bundle.matches);
assert.throws(() => parseBackup('not json', starter), (e) => e instanceof BackupError && e.reason === 'invalid');
assert.throws(() => parseBackup('{"format":"other","version":2}', starter), (e) => (e as BackupError).reason === 'invalid');
assert.throws(
  () => parseBackup(JSON.stringify({ ...toBackup(bundle), version: 99 }), starter),
  (e) => (e as BackupError).reason === 'newer',
);

// Older files are upgraded like older saves: into a category, one position a list, jumps dropped.
const old = parseBackup(
  JSON.stringify({
    format: 'letuny.backup',
    version: 1,
    players: [{ id: 'p', number: 1, name: 'P', position: 'setter', active: true, createdAt: '' }],
    matches: [],
    videos: [],
    assessments: [
      { id: 'j', playerId: 'p', date: '2026-01-01', values: { cmj: 40 }, createdAt: '' },
      { id: 'w', playerId: 'p', date: '2026-01-01', values: { cmj: 40, weight: 70 }, createdAt: '' },
    ],
  }),
  starter,
);
assert.deepEqual(old.categories.map((c) => c.id), ['starter']);
assert.deepEqual(old.players[0].categoryIds, ['starter']);
assert.deepEqual(old.players[0].positions, ['setter']);
assert.deepEqual(old.assessments.map((a) => [a.id, a.values]), [['w', { weight: 70 }]]);

// Stat lines from before tips existed come in with them at zero.
{
  const { tips: _, ...line } = emptyStat('ana');
  const file = { ...toBackup(bundle), version: 2, matches: [{ ...bundle.matches[0], stats: [{ ...line, kills: 3 }] }] };
  const [stat] = parseBackup(JSON.stringify(file), starter).matches[0].stats;
  assert.equal(stat.tips, 0);
  assert.equal(stat.setErrors, 0, 'and set errors and faults, added later still');
  assert.equal(stat.faults, 0);
  assert.equal(stat.kills, 3);
}

// Per-set stats travel with the match, follow a merged player, and are dropped if they no longer fit.
{
  const withSets: Match = {
    ...match('ms', 's18', ['ana']),
    sets: [{ us: 25, them: 20 }, { us: 25, them: 22 }],
    setStats: [
      { stats: [{ ...emptyStat('ana'), kills: 2 }], opponentErrors: 1 },
      { stats: [{ ...emptyStat('ana'), kills: 1 }] },
    ],
  };
  const club: ClubData = { ...sender, matches: [withSets] };
  const back = parseBackup(JSON.stringify(toBackup(club)), starter);
  assert.deepEqual(back.matches[0].setStats, withSets.setStats);

  const broken = { ...toBackup(club), matches: [{ ...withSets, setStats: [withSets.setStats![0]] }] };
  assert.equal('setStats' in parseBackup(JSON.stringify(broken), starter).matches[0], false, 'one entry for two sets does not line up');

  const theirs: ClubData = {
    categories: [cat('r18', 'Sub18')], players: [player('r-ana', 7, 'Ana Díaz', ['r18'])],
    matches: [], videos: [], assessments: [],
  };
  const joined = mergeClub(theirs, club).data.matches[0];
  assert.deepEqual(joined.setStats![0].stats.map((x) => x.playerId), ['r-ana'], 'Ana is recognised inside each set too');
}

// A damaged or hand-edited file never throws: records that can't stand are left out.
{
  const good = bundle.players[0];
  const damaged = {
    ...toBackup(bundle),
    players: [good, { id: 'x', number: 3, name: 'No roster' }, { id: 'y', name: 'No number', categoryIds: ['s18'] }, 'junk', null],
    matches: [
      { ...bundle.matches[0], stats: 'oops', sets: [{ us: 25 }, { us: 25, them: 10 }], sanctions: 'bad' },
      { id: 'lost', categoryId: 'nowhere', stats: [] },
      { id: 'no-category' },
    ],
    videos: 'nope',
    assessments: [{ id: 'a', playerId: 'ana' }],
  };
  const read = parseBackup(JSON.stringify(damaged), starter);
  assert.deepEqual(read.players.map((p) => p.id), [good.id], 'players need a roster and a number');
  assert.equal(read.matches.length, 1, 'a match in a category the file lacks is dropped');
  assert.deepEqual(read.matches[0].stats, []);
  assert.deepEqual(read.matches[0].sets, [{ us: 25, them: 10 }]);
  assert.equal('sanctions' in read.matches[0], false);
  assert.deepEqual([read.videos, read.assessments], [[], []]);
  assert.doesNotThrow(() => mergeClub({ categories: [], players: [], matches: [], videos: [], assessments: [] }, read));
  assert.throws(() => parseBackup('[]', starter), (e) => (e as BackupError).reason === 'invalid');
}

// --- merging into someone who has nothing yet
const empty: ClubData = { categories: [], players: [], matches: [], videos: [], assessments: [] };
const fresh = mergeClub(empty, bundle);
assert.deepEqual(fresh.added, { categories: 1, players: 2, matches: 1, videos: 0, assessments: 0 });

// Importing the same file twice adds nothing the second time.
assert.ok(addedNothing(mergeClub(fresh.data, bundle).added));

// --- merging into another coach of the same club, who made their own Sub18 and Ana
const receiver: ClubData = {
  categories: [cat('r18', 'sub 18')],
  players: [player('r-ana', 7, 'ana díaz', ['r18']), player('r-beto', 10, 'Beto Ruiz', ['r18'])],
  matches: [match('r-m', 'r18', ['r-ana'])],
  videos: [],
  assessments: [],
};
const merged = mergeClub(receiver, bundle);
assert.equal(merged.data.categories.length, 1, 'same name is the same team');
assert.deepEqual(merged.added, { categories: 0, players: 1, matches: 1, videos: 0, assessments: 0 });
const m1 = merged.data.matches.find((m) => m.id === 'm1')!;
assert.equal(m1.categoryId, 'r18');
assert.deepEqual(
  m1.stats.map((s) => s.playerId),
  ['r-ana', 'beto'],
  'Ana is recognised by name and number; Beto wears a different number, so he is someone new',
);
assert.deepEqual(merged.data.matches.find((m) => m.id === 'r-m'), receiver.matches[0], 'own data untouched');

// A full backup carries everything, and a player joins each roster they arrive with.
const full = mergeClub(fresh.data, sender);
assert.deepEqual(full.added, { categories: 1, players: 1, matches: 1, videos: 1, assessments: 1 });
assert.deepEqual(full.data.players.find((p) => p.id === 'ana')!.categoryIds, ['s18', 's20']);

console.log('All sharing assertions passed.');
