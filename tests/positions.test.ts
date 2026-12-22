// Several positions per player, and moving old single-position saves over.
import assert from 'node:assert/strict';

import type { Translate } from '@/i18n';
import { positionLabels, withPositions } from '@/lib/positions';
import type { Player, Position } from '@/types';

const t = ((key: string) => key.replace('position.short.', '#').replace('position.', '')) as Translate;

assert.equal(positionLabels(t, ['outside', 'opposite']), 'outside · opposite', 'main position first');
assert.equal(positionLabels(t, ['setter']), 'setter');
assert.equal(positionLabels(t, ['outside', 'opposite'], true), '#outside/#opposite', 'short codes');

const base = { id: 'p', categoryIds: ['c'], number: 7, name: 'Javelo', active: true, createdAt: '' };

// A save from before: one `position`, no `positions`.
const legacy = { ...base, position: 'opposite' as Position } as unknown as Player & { position: Position };
const migrated = withPositions(legacy);
assert.deepEqual(migrated.positions, ['opposite'], 'the old position becomes the only one');
assert.equal('position' in migrated, false, 'the old field is dropped');

// Already migrated: left exactly as it is.
const current: Player = { ...base, positions: ['outside', 'opposite'] };
assert.equal(withPositions(current), current);

// The defensive specialist is gone: those players are Liberos, once.
const saved = (positions: string[]) => withPositions({ ...base, positions } as unknown as Player).positions;
assert.deepEqual(saved(['defensive_specialist']), ['libero']);
assert.deepEqual(saved(['outside', 'defensive_specialist']), ['outside', 'libero'], 'the main one stays first');
assert.deepEqual(saved(['defensive_specialist', 'libero']), ['libero'], 'not twice');
assert.deepEqual(
  withPositions({ ...base, position: 'defensive_specialist' } as unknown as Player).positions,
  ['libero'],
  'from the oldest saves too',
);
assert.deepEqual(saved(['goalkeeper']), ['outside'], 'one the app never had');

// Nothing at all (a corrupt save): falls back rather than leaving it empty.
assert.deepEqual(withPositions({ ...base } as unknown as Player).positions, ['outside']);

console.log('All position assertions passed.');
