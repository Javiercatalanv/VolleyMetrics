// The Libero in the rotation (FIVB 19.3): on for a back-row player, never
// serving, back off at position 4 — and only one replacement per interruption.
import assert from 'node:assert/strict';

import { onCourt, playersOnCourt, rotationState } from '@/lib/rotation';
import type { LiveMatch, LiveSubstitution, RotationBase } from '@/types';

// Middles M1 and M2 stand opposite each other (index 0 = position 1 … 5 = position 6).
// M1 starts in position 1, M2 in position 4.
const us = ['M1', 'S', 'O1', 'M2', 'OP', 'O2'];
let seq = 0;
const live = (teams: ('us' | 'them')[], subs: LiveSubstitution[] = []): LiveMatch => ({
  id: 'l', opponent: 'Rival', date: '2026-09-26', venue: 'home', bestOf: 5, startedAt: '', closedSets: 0,
  points: teams.map((team) => ({ id: `p${seq++}`, team, setIndex: 0 })),
  substitutions: subs,
});
const base = (serving: 'us' | 'them', over: Partial<RotationBase> = {}): RotationBase => ({
  setIndex: 0, afterPointId: null, afterCount: 0, serving, us, them: [null, null, null, null, null, null],
  libero: 'L', liberoFor: ['M1', 'M2'], ...over,
});
const at = (teams: ('us' | 'them')[], serving: 'us' | 'them', over: Partial<RotationBase> = {}) =>
  rotationState(live(teams), base(serving, over));

// --- M1 serves first: the Libero can't serve (19.3.1.3), so M1 stays on
let s = at([], 'us');
assert.equal(s.libero, undefined, 'M1 serves');
assert.equal(at(['us', 'us'], 'us').libero, undefined, 'and keeps serving while we win');

// --- we lose the serve: the Libero comes on for M1, still in position 1
s = at(['us', 'them'], 'us');
assert.deepEqual(s.libero, { playerId: 'L', index: 0, replacing: 'M1' });
assert.deepEqual(onCourt(s), ['L', 'S', 'O1', 'M2', 'OP', 'O2']);
assert.deepEqual(s.us, us, 'the line-up itself never changes: M1 keeps the spot');

// --- receiving first with M1 in the back row: the Libero is on from the start
assert.equal(at([], 'them').libero?.replacing, 'M1');

// --- M1's spot rotates 1 → 6 → 5 with the Libero in it, then to 4: M1 comes back
s = at(['them', 'us'], 'them'); // side-out: we rotate once, M1's spot to 6
assert.equal(s.libero?.index, 5, 'position 6');
s = at(['them', 'us', 'them', 'us'], 'them'); // twice: position 5
assert.equal(s.libero?.index, 4, 'position 5');
s = at(['them', 'us', 'them', 'us', 'them', 'us'], 'them'); // three times: position 4
assert.equal(onCourt(s)[3], 'M1', 'M1 is back at the net');
assert.equal(s.us[0], 'M2', 'M2 rotated into position 1 at the same moment…');
assert.equal(s.libero, undefined, '…and serves, so the Libero stays off');

// --- M2 loses the serve: the Libero comes on for M2
s = at(['them', 'us', 'them', 'us', 'them', 'us', 'them'], 'them');
assert.deepEqual(s.libero, { playerId: 'L', index: 0, replacing: 'M2' });

// --- the Libero follows the spot: a substitute for M1 is replaced the same way
{
  const l = live(['them']);
  const sub: LiveSubstitution = {
    id: 'x', setIndex: 0, afterPointId: null, afterCount: 0, out: 'M1', in: 'B1',
  };
  const withSub = rotationState({ ...l, substitutions: [sub] }, base('them'));
  assert.deepEqual(withSub.libero, { playerId: 'L', index: 0, replacing: 'B1' });
}

// --- one replacement per interruption (19.3.2.1): no going straight from one player to another
{
  // The Libero is for M1 and O1, who aren't opposite each other. Receiving, M1 in position 1.
  const over = { liberoFor: ['M1', 'O1'] };
  s = at([], 'them', over);
  assert.equal(s.libero?.replacing, 'M1');
  // Three side-outs: M1's spot goes 1 → 6 → 5 → 4, while O1 serves, loses it, and reaches 6.
  const path: ('us' | 'them')[] = ['us', 'them', 'us', 'them', 'us'];
  s = at(path.slice(0, 4), 'them', over);
  assert.equal(s.libero?.replacing, 'M1', 'O1 in the back row too, but the Libero stays with M1');
  s = at(path, 'them', over);
  assert.equal(onCourt(s)[3], 'M1', 'M1 back at the net');
  assert.equal(s.us[5], 'O1', 'O1 in position 6');
  assert.equal(s.libero, undefined, 'the Libero can’t come straight on for O1…');
  s = at([...path, 'us'], 'them', over);
  assert.equal(s.libero?.replacing, 'O1', '…only after a rally');
}

// --- without a Libero, or with one wrongly placed in the six, nothing changes
assert.equal(at(['them'], 'us', { libero: undefined }).libero, undefined);
assert.equal(at(['them'], 'us', { libero: 'S' }).libero, undefined, 'a line-up player can’t be the Libero');

// --- who can be credited with a point: exactly who is on court now
{
  const withBase = (l: LiveMatch, over: Partial<RotationBase> = {}): LiveMatch => ({ ...l, rotations: [base('us', over)] });
  // M1 serving: the six starters.
  assert.deepEqual(playersOnCourt(withBase(live(['us'])))?.sort(), [...us].sort());
  // Serve lost: the Libero is on court instead of M1.
  const libero = playersOnCourt(withBase(live(['us', 'them'])))!;
  assert.ok(libero.includes('L') && !libero.includes('M1'));
  // A substitution shows straight away: B1 in, O1 out.
  const sub: LiveSubstitution = {
    id: 'y', setIndex: 0, afterPointId: null, afterCount: 0, out: 'O1', in: 'B1',
  };
  const subbed = playersOnCourt(withBase(live(['us'], [sub])))!;
  assert.ok(subbed.includes('B1') && !subbed.includes('O1'));
  // Unknown or incomplete positions: nobody can be ruled out.
  assert.equal(playersOnCourt(live(['us'])), undefined, 'no positions entered');
  assert.equal(
    playersOnCourt(withBase(live(['us']), { us: ['M1', 'S', null, 'M2', 'OP', 'O2'] })),
    undefined,
    'a gap in the six',
  );
}

console.log('All libero assertions passed.');
