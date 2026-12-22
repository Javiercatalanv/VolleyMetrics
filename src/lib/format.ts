/** Hitting/reception efficiency, shown the way a scoresheet shows it (.284; a perfect one, 1.000). */
export const formatEfficiency = (value: number | null) => {
  if (value === null) return '—';
  const thousandths = Math.abs(Math.round(value * 1000));
  const whole = Math.floor(thousandths / 1000) || '';
  return `${value < 0 ? '-' : ''}${whole}.${String(thousandths % 1000).padStart(3, '0')}`;
};

export const formatPercent = (value: number | null, locale: string) =>
  value === null ? '—' : `${Math.round(value * 100).toLocaleString(locale)}%`;

export const formatNumber = (value: number, locale: string) => value.toLocaleString(locale);

/** "25-21 · 23-25 · 15-11" */
export const formatSets = (sets: { us: number; them: number }[]) =>
  sets.map((s) => `${s.us}-${s.them}`).join(' · ');

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export const todayISO = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

export const toISODate = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};

/** "12 dic": a date where the year is a given. */
export const shortDate = (iso: string, locale: string) => {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString(locale, { day: 'numeric', month: 'short' }).replace('.', '');
};

/** "+9", "−7", "±0": a difference, signed with a real minus. */
export const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value)}`;
