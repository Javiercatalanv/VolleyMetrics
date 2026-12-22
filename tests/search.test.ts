// The desktop search box: accents, case, competitions and jersey numbers.
import assert from 'node:assert/strict';

import { findIn, searchClub } from '@/lib/search';
import type { Match, Player } from '@/types';

assert.deepEqual(findIn('Vóley Pacífico', 'voley'), [0, 5]);
assert.deepEqual(findIn('Vóley Pacífico', 'PACÍ'), [6, 10]);
assert.equal(findIn('Club Andes', '  '), null);
assert.equal(findIn('Club Andes', 'sur'), null);

const match = (id: string, opponent: string, competition?: string): Match =>
  ({ id, opponent, competition, categoryId: 'c', date: '2026-12-01', venue: 'home', sets: [], stats: [], createdAt: '' });
const player = (id: string, number: number, name: string): Player =>
  ({ id, number, name, positions: ['setter'], active: true, categoryIds: ['c'], createdAt: '' });
const club = {
  matches: [match('m1', 'Club Andes', 'Liga Regional'), match('m2', 'Deportivo Sur')],
  players: [player('p1', 1, 'Sebastián Mora'), player('p2', 14, 'Joaquín Vera')],
};
const found = (query: string) => {
  const hits = searchClub(club, query);
  return [...hits.matches, ...hits.players].map((h) => h.id);
};
assert.deepEqual(found('an'), ['m1', 'p1']);
assert.deepEqual(found('liga'), ['m1']);
assert.deepEqual(found('1'), ['p1', 'p2']);
assert.deepEqual(found('#14'), ['p2']);
assert.deepEqual(found(''), []);
assert.equal(searchClub({ matches: Array.from({ length: 9 }, (_, i) => match(`x${i}`, 'Sur')), players: [] }, 'sur').matches.length, 5);
