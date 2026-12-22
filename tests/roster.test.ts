// Jersey numbers, and adding players while the line-up is being filled in.
import assert from 'node:assert/strict';

import { nextToAdd, parseNumber, wearing } from '@/lib/roster';
import type { Player } from '@/types';

assert.equal(parseNumber('7'), 7);
assert.equal(parseNumber(' 07 '), 7);
assert.equal(parseNumber('0'), 0);
assert.equal(parseNumber('99'), 99);
for (const bad of ['', ' ', '100', '-1', '7a', '1.5']) assert.equal(parseNumber(bad), null, `"${bad}"`);

const player = (id: string, number: number, categoryIds: string[]): Player => ({
  id,
  number,
  categoryIds,
  name: id,
  positions: ['outside'],
  active: true,
  createdAt: '',
});
const players = [player('ana', 7, ['sub18']), player('eva', 9, ['sub18', 'sub20'])];
assert.equal(wearing(players, 7, ['sub18'])?.id, 'ana');
assert.equal(wearing(players, 7, ['sub20']), undefined, 'another squad may repeat it');
assert.equal(wearing(players, 9, ['sub20'])?.id, 'eva', 'on several rosters');
assert.equal(wearing(players, 7, ['sub18'], 'ana'), undefined, 'their own number');

assert.equal(nextToAdd(['a', null, null, null, null, null], 0), 1, 'nobody left to pick: on to the next one');
assert.equal(nextToAdd(['a', null, null, null, null, null], 2), null, 'there are others to pick from');
assert.equal(nextToAdd(['a', 'b', 'c', 'd', 'e', 'f'], 0), null, 'all six placed');

console.log('All roster assertions passed.');
