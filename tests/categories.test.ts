// Categories: filtering, the pre-categories migration, and what deleting one removes.
import assert from 'node:assert/strict';

import {
  assignToCategory,
  categoryFootprint,
  isCategoryNameTaken,
  matchesIn,
  playersIn,
  videosIn,
  withoutCategory,
  type ClubData,
} from '@/lib/categories';
import { emptyStat, type Category, type Match, type Player, type Video } from '@/types';

const cat = (id: string, name: string): Category => ({ id, name, createdAt: `2026-01-0${id.slice(1)}` });
const player = (id: string, categoryIds: string[]): Player => ({
  id, categoryIds, number: 1, name: id, positions: ['outside'], active: true, createdAt: '2026-01-01',
});
const match = (id: string, categoryId: string, playerIds: string[]): Match => ({
  id, categoryId, opponent: 'Rival', date: '2026-02-01', venue: 'home', sets: [{ us: 25, them: 20 }],
  stats: playerIds.map(emptyStat), createdAt: '2026-02-01',
});
const video = (id: string, categoryId: string): Video => ({
  id, categoryId, youtubeId: 'dQw4w9WgXcQ', createdAt: '2026-02-01',
});

const sub18 = cat('c1', 'Sub18');
const sub20 = cat('c2', 'Sub20');
const club: ClubData = {
  categories: [sub18, sub20],
  players: [
    player('ana', ['c1']), // only Sub18
    player('beto', ['c1', 'c2']), // plays up: both
    player('caro', ['c2']), // only Sub20
  ],
  matches: [match('m1', 'c1', ['ana', 'beto']), match('m2', 'c2', ['beto', 'caro'])],
  videos: [video('v1', 'c1'), video('v2', 'c2'), video('v3', 'c2')],
  assessments: [
    { id: 'a1', playerId: 'ana', date: '2026-02-01', values: { weight: 60 }, createdAt: '2026-02-01' },
    { id: 'a2', playerId: 'beto', date: '2026-02-01', values: { weight: 65 }, createdAt: '2026-02-01' },
  ],
};

// --- filtering
assert.deepEqual(playersIn(club.players, 'c1').map((p) => p.id), ['ana', 'beto']);
assert.deepEqual(playersIn(club.players, 'c2').map((p) => p.id), ['beto', 'caro'], 'a player can be in several');
assert.deepEqual(matchesIn(club.matches, 'c2').map((m) => m.id), ['m2']);
assert.deepEqual(videosIn(club.videos, 'c2').map((v) => v.id), ['v2', 'v3']);

// --- names
assert.equal(isCategoryNameTaken(club.categories, 'sub 18'), true, 'case and spaces are ignored');
assert.equal(isCategoryNameTaken(club.categories, ' SUB20 '), true);
assert.equal(isCategoryNameTaken(club.categories, 'Sub16'), false);
assert.equal(isCategoryNameTaken(club.categories, 'Sub18', 'c1'), false, 'renaming to its own name is fine');

// --- deleting a category
assert.deepEqual(categoryFootprint(club, 'c1'), { matches: 1, videos: 1, onlyHere: 1 });
const after = withoutCategory(club, 'c1');
assert.deepEqual(after.categories.map((c) => c.id), ['c2']);
assert.deepEqual(after.matches.map((m) => m.id), ['m2'], 'its matches go');
assert.deepEqual(after.videos.map((v) => v.id), ['v2', 'v3'], 'its videos go');
assert.deepEqual(after.players.map((p) => p.id), ['beto', 'caro'], 'only-here players go, the rest stay');
assert.deepEqual(after.players.find((p) => p.id === 'beto')?.categoryIds, ['c2'], 'membership is dropped');
assert.deepEqual(after.matches[0].stats.map((s) => s.playerId), ['beto', 'caro']);
assert.deepEqual(after.assessments.map((a) => a.id), ['a2'], "deleted players' physical tests go with them");

// A deleted player's stat lines in other categories' matches go with them.
const stray: ClubData = { ...club, matches: [...club.matches, match('m3', 'c2', ['ana'])] };
assert.deepEqual(withoutCategory(stray, 'c1').matches.find((m) => m.id === 'm3')?.stats, []);

// --- migrating a save from before categories
const legacy = {
  players: [{ ...player('ana', []), categoryIds: undefined as unknown as string[] }],
  matches: [{ ...match('m1', '', ['ana']), categoryId: undefined as unknown as string }],
  videos: [{ ...video('v1', ''), categoryId: undefined as unknown as string }],
  assessments: [],
};
const starter = cat('c9', 'My team');
const migrated = assignToCategory(legacy, starter);
assert.deepEqual(migrated.categories, [starter]);
assert.deepEqual(migrated.players[0].categoryIds, ['c9'], 'players join the starter category');
assert.equal(migrated.matches[0].categoryId, 'c9', 'so do matches');
assert.equal(migrated.videos[0].categoryId, 'c9', 'and videos');

console.log('All category assertions passed.');
