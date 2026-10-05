// Physical tests: reading typed values, and comparing measurements over time.
import assert from 'node:assert/strict';

import {
  changeTone,
  metricSeries,
  metricSpec,
  parseMeasurement,
  summarizeMetric,
  type MetricSpec,
} from '@/lib/physical';
import type { Assessment } from '@/types';

// --- parsing what a coach types
assert.equal(parseMeasurement('45.5'), 45.5);
assert.equal(parseMeasurement('45,5'), 45.5, 'comma decimal, as typed in Spanish');
assert.equal(parseMeasurement(' 180 '), 180);
assert.equal(parseMeasurement('72 kg'), 72, 'unit left on');
assert.equal(parseMeasurement('38.26'), 38.3, 'rounded to one decimal');
assert.equal(parseMeasurement(''), null);
assert.equal(parseMeasurement('abc'), null);
assert.equal(parseMeasurement('-3'), null);
assert.equal(parseMeasurement('4.5.1'), null);

// --- comparing over time
const session = (id: string, date: string, values: Assessment['values'], createdAt = date): Assessment => ({
  id, playerId: 'p1', date, values, createdAt,
});
const history = [
  // Entered out of order on purpose: comparisons go by test date.
  session('a3', '2026-06-01', { weight: 71.5 }),
  session('a1', '2026-02-01', { height: 180, weight: 70 }),
  session('a2', '2026-04-01', { height: 181, weight: 70.5 }),
];

assert.deepEqual(metricSeries(history, 'weight').map((p) => p.value), [70, 70.5, 71.5]);
assert.deepEqual(metricSeries(history, 'height').map((p) => p.value), [180, 181], 'skips sessions without it');

assert.deepEqual(summarizeMetric(history, 'weight'), {
  latest: { date: '2026-06-01', value: 71.5 },
  change: 1,
  count: 3,
});
assert.equal(summarizeMetric(history, 'height')?.latest.date, '2026-04-01', 'latest is the last one that measured it');
assert.equal(summarizeMetric([history[1]], 'height')?.change, null, 'one measurement: nothing to compare');
assert.equal(summarizeMetric([], 'weight'), null);

// Two tests on the same day: the one entered later counts as the latest.
const sameDay = [
  session('b2', '2026-05-01', { weight: 71 }, '2026-05-01T18:00'),
  session('b1', '2026-05-01', { weight: 69 }, '2026-05-01T10:00'),
];
assert.equal(summarizeMetric(sameDay, 'weight')?.latest.value, 71);

// --- what counts as progress
assert.equal(changeTone(metricSpec('weight'), 1), 'neutral', 'weight is neither better nor worse');
assert.equal(changeTone(metricSpec('height'), -1), 'neutral');
const better: MetricSpec = { ...metricSpec('height'), higherIsBetter: true };
assert.equal(changeTone(better, 1.5), 'win', 'a higher number is progress when higher is better');
assert.equal(changeTone(better, -2), 'loss');
assert.equal(changeTone(better, 0), 'neutral');
assert.equal(changeTone(better, null), 'neutral');

console.log('All physical-test assertions passed.');
