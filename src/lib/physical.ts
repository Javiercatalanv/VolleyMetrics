import type { Assessment, PhysicalMetric } from '@/types';

export type MetricGroup = 'body';

export interface MetricSpec {
  key: PhysicalMetric;
  group: MetricGroup;
  unit: 'cm' | 'kg';
  /** Plausible range, to catch a typo like 725 for 72.5 before it is saved. */
  min: number;
  max: number;
  /** Whether a higher number is progress. Null for body size, which isn't better or worse. */
  higherIsBetter: boolean | null;
}

/** In display order. Strength (and anything else) slots in here later. */
export const PHYSICAL_METRICS: MetricSpec[] = [
  { key: 'height', group: 'body', unit: 'cm', min: 50, max: 250, higherIsBetter: null },
  { key: 'weight', group: 'body', unit: 'kg', min: 20, max: 250, higherIsBetter: null },
];

export const METRIC_GROUPS: MetricGroup[] = ['body'];

export const metricSpec = (key: PhysicalMetric) => PHYSICAL_METRICS.find((m) => m.key === key)!;

/**
 * Reads what a coach types: "45.5" or "45,5" (the comma is the decimal mark in
 * Spanish), with stray spaces or the unit left on. Null for empty or unreadable.
 */
export const parseMeasurement = (input: string): number | null => {
  const cleaned = input.trim().replace(/\s*(cm|kg)$/i, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 10) / 10;
};

/** One decimal at most, in the user's locale ("45,5" in Spanish). */
export const formatMeasurement = (value: number, locale: string) =>
  value.toLocaleString(locale, { maximumFractionDigits: 1 });

/** Oldest first; same-day sessions keep the order they were entered in. */
const chronological = (a: Assessment, b: Assessment) =>
  a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

export const assessmentsFor = (assessments: Assessment[], playerId: string) =>
  assessments.filter((a) => a.playerId === playerId).sort(chronological);

/** Every recorded value of one metric, oldest first. */
export const metricSeries = (assessments: Assessment[], key: PhysicalMetric) =>
  [...assessments]
    .sort(chronological)
    .flatMap((a) => (a.values[key] === undefined ? [] : [{ date: a.date, value: a.values[key]! }]));

export interface MetricSummary {
  latest: { date: string; value: number };
  /** Latest minus the measurement before it; null with only one. */
  change: number | null;
  count: number;
}

/** The latest value and how it moved since the previous test. Null if never measured. */
export const summarizeMetric = (
  assessments: Assessment[],
  key: PhysicalMetric,
): MetricSummary | null => {
  const series = metricSeries(assessments, key);
  if (series.length === 0) return null;
  const latest = series[series.length - 1];
  const previous = series[series.length - 2];
  return {
    latest,
    change: previous ? Math.round((latest.value - previous.value) * 10) / 10 : null,
    count: series.length,
  };
};

/** Whether a change reads as progress, a setback, or neither — for colouring it. */
export const changeTone = (spec: MetricSpec, change: number | null): 'win' | 'loss' | 'neutral' => {
  if (!change || spec.higherIsBetter === null) return 'neutral';
  return change > 0 === spec.higherIsBetter ? 'win' : 'loss';
};

/**
 * Keeps only the metrics still tracked: older saves and shared files may carry
 * jump tests (CMJ, SJ). Null when nothing tracked is left, so the session can go.
 */
export const withTrackedValues = (assessment: Assessment): Assessment | null => {
  const values: Assessment['values'] = {};
  for (const { key } of PHYSICAL_METRICS) {
    if (typeof assessment.values?.[key] === 'number') values[key] = assessment.values[key];
  }
  return Object.keys(values).length > 0 ? { ...assessment, values } : null;
};
