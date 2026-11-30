import type { Translate } from '@/i18n';
import { formatEfficiency, formatPercent } from '@/lib/format';
import {
  OUR_ERRORS,
  THEIR_PLAY,
  attackPoints,
  hittingPct,
  lostPoints,
  performanceScore,
  positiveReceptionPct,
  matchResult,
  pointSources,
  points,
  setsLost,
  setsWon,
  sumCauses,
  sumStats,
  totalErrors,
  totalSources,
  unrecordedLost,
  unrecordedPoints,
  type LostPoints,
  type PointSources,
  type Result,
  type StatTotals,
} from '@/lib/stats';
import type { Match, Player, PlayerMatchStat, Sanction } from '@/types';

/**
 * A finished match as people read it — the numbers behind the shared image
 * and the PDF report, worked out once so both say the same.
 */
export interface MatchReport {
  result: Result;
  setsWon: number;
  setsLost: number;
  totals: StatTotals;
  points: number;
  hitting: number | null;
  sources: PointSources;
  unrecorded: number;
  lost: LostPoints;
  lostUnrecorded: number;
  /** Players with a stat line, top scorer first. */
  rows: { player: Player; stat: PlayerMatchStat; points: number; errors: number }[];
  sanctions: Sanction[];
}

export const matchReport = (match: Match, playerById: Map<string, Player>): MatchReport => {
  const totals = sumStats(match.stats);
  const rows = match.stats
    .flatMap((stat) => {
      const player = playerById.get(stat.playerId);
      return player ? [{ player, stat, points: points(stat), errors: totalErrors(stat) }] : [];
    })
    .sort((a, b) => b.points - a.points || a.player.number - b.player.number);
  return {
    result: matchResult(match),
    setsWon: setsWon(match),
    setsLost: setsLost(match),
    totals,
    points: points(totals),
    hitting: hittingPct(totals),
    sources: pointSources([match]),
    unrecorded: unrecordedPoints(match),
    lost: lostPoints([match]),
    lostUnrecorded: unrecordedLost(match),
    rows,
    sanctions: match.sanctions ?? [],
  };
};

/** Names and notes are typed by people: never let them become markup. */
export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export interface ReportContext {
  t: Translate;
  locale: string;
  formatDate: (iso: string, style?: 'short' | 'long') => string;
  /** Our side's name: the team (category) the match belongs to. */
  teamName: string;
  playerById: Map<string, Player>;
}

/**
 * "Sub18 vs Club Deportivo Sur (2026-09-20)" — the name people see on a shared
 * match, without the extension: both teams, and the day, so two matches against
 * the same rival don't look alike. Only characters no phone allows in a file
 * name are left out; accents and spaces stay, as typed.
 */
export const matchFileName = (teamName: string, match: Match) => {
  const clean = (text: string) =>
    text
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60)
      .trim();
  const title = [clean(teamName), clean(match.opponent)].filter(Boolean).join(' vs ');
  return `${title} (${match.date})`;
};

/**
 * The full match report as a printable page (A4): result and sets, team
 * numbers, where each side's points came from, every player's line and the
 * cards. Light colours whatever the app's theme, since it's meant for paper
 * and for other people's screens.
 */
export const reportHtml = (match: Match, report: MatchReport, ctx: ReportContext): string => {
  const { t, locale, formatDate, teamName, playerById } = ctx;
  const e = escapeHtml;
  const pct = (count: number, total: number) => (total > 0 ? formatPercent(count / total, locale) : '—');

  const bars = (rows: { label: string; value: number }[], total: number, max: number, top?: string) =>
    rows
      .map(
        ({ label, value }) => `
        <div class="bar-row">
          <div class="bar-label"><span>${e(label)}</span><b>${value} · ${pct(value, total)}</b></div>
          <div class="track"><div class="fill${label === top ? ' top' : ''}" style="width:${
            max > 0 ? Math.max(2, (value / max) * 100) : 0
          }%"></div></div>
        </div>`,
      )
      .join('');

  // --- where our points came from
  const ourRows = [
    { label: t('stats.source.attack'), value: report.sources.attack },
    { label: t('stats.source.block'), value: report.sources.block },
    { label: t('stats.source.serve'), value: report.sources.serve },
    { label: t('stats.source.opponentErrors'), value: report.sources.opponentErrors },
    ...(report.unrecorded > 0 ? [{ label: t('stats.source.unrecorded'), value: report.unrecorded }] : []),
  ];
  const ourTotal = ourRows.reduce((sum, r) => sum + r.value, 0);
  const ourMax = Math.max(...ourRows.map((r) => r.value), 0);
  const ourTop = [...ourRows].sort((a, b) => b.value - a.value)[0]?.label;

  // --- where theirs came from
  const lostTotal = sumCauses(report.lost) + report.lostUnrecorded;
  const lostMax = Math.max(report.lostUnrecorded, ...Object.values(report.lost), 0);
  const lostTop = [...THEIR_PLAY, ...OUR_ERRORS].sort((a, b) => report.lost[b] - report.lost[a])[0];
  const lostGroup = (title: string, causes: typeof THEIR_PLAY) => {
    const count = sumCauses(report.lost, causes);
    if (count === 0) return '';
    return `<div class="group">${e(t('stats.groupTotal', { group: title, count, percent: pct(count, lostTotal) }))}</div>${bars(
      causes.filter((c) => report.lost[c] > 0).map((c) => ({ label: t(`cause.${c}`), value: report.lost[c] })),
      lostTotal,
      lostMax,
      lostTop ? t(`cause.${lostTop}`) : undefined,
    )}`;
  };

  const tile = (label: string, value: string) =>
    `<div class="tile"><div class="n">${e(value)}</div><div class="l">${e(label)}</div></div>`;

  const cols: [string, (r: MatchReport['rows'][number]) => string][] = [
    [t('report.col.points'), (r) => String(r.points)],
    [t('report.col.kills'), (r) => String(r.stat.kills)],
    [t('report.col.tips'), (r) => String(r.stat.tips)],
    [t('report.col.blockOuts'), (r) => String(r.stat.blockOuts)],
    [t('report.col.aces'), (r) => String(r.stat.aces)],
    [t('report.col.blocks'), (r) => String(r.stat.blocks)],
    [t('report.col.digs'), (r) => String(r.stat.digs)],
    [t('report.col.assists'), (r) => String(r.stat.assists)],
    [t('report.col.errors'), (r) => String(r.errors)],
    [t('report.col.hitting'), (r) => formatEfficiency(hittingPct(r.stat))],
  ];

  const who = (card: Sanction) => {
    if (card.member === 'player') {
      const player = card.playerId ? playerById.get(card.playerId) : undefined;
      if (player) return `#${player.number} ${player.name}`;
      if (card.number) return `#${card.number}`;
    }
    return t(`sanctions.member.${card.member}`);
  };
  const cardClass = (kind: Sanction['kind']) =>
    kind === 'warning' || kind === 'delayWarning'
      ? '<i class="cy"></i>'
      : kind === 'penalty' || kind === 'delayPenalty'
        ? '<i class="cr"></i>'
        : kind === 'expulsion'
          ? '<i class="cy"></i><i class="cr joined"></i>'
          : '<i class="cr"></i> <i class="cy"></i>';

  const meta = [
    formatDate(match.date, 'long'),
    t(`matches.venue.${match.venue}`),
    match.competition,
  ].filter(Boolean) as string[];

  return `<!doctype html>
<html lang="${locale.slice(0, 2)}">
<head>
<meta charset="utf-8" />
<title>${e(`${teamName} vs ${match.opponent}`)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #18181B; font-size: 11px; line-height: 1.35; margin: 0; }
  .brand { color: #6D28D9; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; font-size: 9px; }
  h1 { font-size: 26px; margin: 4px 0 2px; letter-spacing: -.01em; }
  .meta { color: #52525B; }
  .result { display: flex; align-items: center; gap: 12px; margin: 14px 0 10px; }
  .badge { padding: 3px 10px; border-radius: 999px; font-weight: 700; font-size: 12px; }
  .win { background: #F0FDF4; color: #15803D; } .loss { background: #FEF2F2; color: #B91C1C; } .draw { background: #F4F4F5; color: #52525B; }
  .big { font-size: 34px; font-weight: 800; letter-spacing: -.02em; }
  .sets { display: flex; gap: 8px; flex-wrap: wrap; }
  .set { border: 1px solid #E4E4E7; border-radius: 8px; padding: 6px 12px; text-align: center; min-width: 64px; }
  .set .k { color: #646B77; font-size: 9px; text-transform: uppercase; letter-spacing: .06em; }
  .set .s { font-size: 15px; font-weight: 700; } .set .w { color: #15803D; } .set .x { color: #B91C1C; }
  h2 { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #646B77; margin: 22px 0 8px; }
  .tiles { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
  .tile { border: 1px solid #E4E4E7; border-radius: 8px; padding: 8px 10px; }
  .tile .n { font-size: 18px; font-weight: 800; } .tile .l { color: #646B77; font-size: 9px; text-transform: uppercase; letter-spacing: .04em; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .group { color: #646B77; font-size: 9px; text-transform: uppercase; letter-spacing: .06em; margin: 10px 0 4px; }
  .bar-row { margin: 6px 0; } .bar-label { display: flex; justify-content: space-between; gap: 8px; }
  .track { height: 6px; background: #EDEDEF; border-radius: 3px; margin-top: 3px; }
  .fill { height: 6px; background: #D4D4D8; border-radius: 3px; } .fill.top { background: #7C3AED; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { padding: 5px 6px; border-bottom: 1px solid #E4E4E7; text-align: right; }
  th:nth-child(1), td:nth-child(1) { text-align: left; width: 26px; color: #646B77; }
  th:nth-child(2), td:nth-child(2) { text-align: left; }
  th { color: #646B77; font-size: 9px; text-transform: uppercase; letter-spacing: .04em; font-weight: 600; }
  tbody tr:nth-child(even) td { background: #FAFAFA; }
  tr { page-break-inside: avoid; }
  tfoot td { font-weight: 700; border-top: 1.5px solid #D4D4D8; border-bottom: none; }
  .cy, .cr { display: inline-block; width: 8px; height: 11px; border-radius: 1.5px; vertical-align: -1px; }
  .cy { background: #FACC15; border: 1px solid #A16207; } .cr { background: #DC2626; border: 1px solid #DC2626; } .joined { margin-left: -4px; }
  .cards td:nth-child(1) { width: auto; }
  .notes { border: 1px solid #E4E4E7; border-radius: 8px; padding: 10px 12px; white-space: pre-wrap; color: #52525B; }
  td.up { color: #15803D; font-weight: 700; } td.down { color: #B91C1C; font-weight: 700; }
  .note { color: #646B77; font-size: 9px; margin: 6px 0 0; }
  footer { margin-top: 28px; color: #646B77; font-size: 9px; text-align: center; }
</style>
</head>
<body>
  <div class="brand">${e(t('report.title'))}</div>
  <h1>${e(teamName)} vs ${e(match.opponent)}</h1>
  <div class="meta">${meta.map(e).join(' · ')}</div>

  <div class="result">
    <span class="badge ${report.result}">${e(t(`matches.${report.result}`))}</span>
    <span class="big">${report.setsWon}–${report.setsLost}</span>
  </div>
  <div class="sets">
    ${match.sets
      .map(
        (set, i) => `<div class="set"><div class="k">${e(t('matches.set', { n: i + 1 }))}</div>
        <div class="s"><span class="${set.us > set.them ? 'w' : ''}">${set.us}</span> – <span class="${set.them > set.us ? 'x' : ''}">${set.them}</span></div></div>`,
      )
      .join('')}
  </div>

  ${
    report.rows.length > 0
      ? `<h2>${e(t('report.keyNumbers'))}</h2>
  <div class="tiles">
    ${tile(t('stat.points'), String(report.points))}
    ${tile(t('stat.kills'), String(report.totals.kills))}
    ${tile(t('stat.tips'), String(report.totals.tips))}
    ${tile(t('stat.blockOuts'), String(report.totals.blockOuts))}
    ${tile(t('stat.aces'), String(report.totals.aces))}
    ${tile(t('stat.blocks'), String(report.totals.blocks))}
    ${tile(t('stat.hittingPct'), formatEfficiency(report.hitting))}
  </div>`
      : ''
  }

  ${
    totalSources(report.sources) > 0 || sumCauses(report.lost) > 0
      ? `<div class="cols">
    <div>${
      totalSources(report.sources) > 0
        ? `<h2>${e(t('stats.pointSources'))}</h2>${bars(ourRows, ourTotal, ourMax, ourTop)}`
        : ''
    }</div>
    <div>${
      sumCauses(report.lost) > 0
        ? `<h2>${e(t('stats.lostSources'))}</h2>${lostGroup(t('live.group.theirPlay'), THEIR_PLAY)}${lostGroup(
            t('live.group.ourErrors'),
            OUR_ERRORS,
          )}${
            report.lostUnrecorded > 0
              ? bars([{ label: t('stats.source.unrecorded'), value: report.lostUnrecorded }], lostTotal, lostMax)
              : ''
          }`
        : ''
    }</div>
  </div>`
      : ''
  }

  ${
    report.rows.length > 0
      ? `<h2>${e(t('matches.playerStats'))}</h2>
  <table>
    <thead><tr><th>#</th><th>${e(t('report.col.player'))}</th>${cols.map(([h]) => `<th>${e(h)}</th>`).join('')}</tr></thead>
    <tbody>
      ${report.rows
        .map(
          (r) =>
            `<tr><td>${r.player.number}</td><td>${e(r.player.name)}</td>${cols
              .map(([, value]) => `<td>${e(value(r))}</td>`)
              .join('')}</tr>`,
        )
        .join('')}
    </tbody>
    <tfoot><tr><td></td><td>${e(t('common.total'))}</td>${[
      String(report.points),
      String(report.totals.kills),
      String(report.totals.tips),
      String(report.totals.blockOuts),
      String(report.totals.aces),
      String(report.totals.blocks),
      String(report.totals.digs),
      String(report.totals.assists),
      String(report.rows.reduce((sum, r) => sum + r.errors, 0)),
      formatEfficiency(report.hitting),
    ]
      .map((v) => `<td>${e(v)}</td>`)
      .join('')}</tr></tfoot>
  </table>`
      : ''
  }

  ${
    report.rows.length > 0
      ? `<h2>${e(t('score.title'))}</h2>
  <table>
    <thead><tr><th>#</th><th>${e(t('report.col.player'))}</th><th>#</th><th>+</th><th>!</th><th>−</th><th>${e(
      t('score.col.attack'),
    )}</th><th>${e(t('score.col.aces'))}</th><th>${e(t('score.col.total'))}</th></tr></thead>
    <tbody>
      ${[...report.rows]
        .sort((a, b) => performanceScore(b.stat) - performanceScore(a.stat) || a.player.number - b.player.number)
        .map((r) => {
          const total = performanceScore(r.stat);
          return `<tr><td>${r.player.number}</td><td>${e(r.player.name)}</td><td>${r.stat.receptionPerfect}</td><td>${
            r.stat.receptionPositive
          }</td><td>${r.stat.receptionOk}</td><td>${
            r.stat.receptionNegative + r.stat.receptionOver + r.stat.receptionErrors
          }</td><td>${attackPoints(r.stat)}</td><td>${
            r.stat.aces
          }</td><td class="${total > 0 ? 'up' : total < 0 ? 'down' : ''}">${total > 0 ? `+${total}` : total}</td></tr>`;
        })
        .join('')}
    </tbody>
  </table>
  <p class="note">${e(t('score.hint'))} · ${e(
    t('score.footnote', { pct: formatPercent(positiveReceptionPct(report.totals), locale) }),
  )}</p>`
      : ''
  }

  ${
    report.sanctions.length > 0
      ? `<h2>${e(t('matches.sanctions'))}</h2>
  <table class="cards"><tbody>
    ${report.sanctions
      .map(
        (card) =>
          `<tr><td>${cardClass(card.kind)}</td><td>${e(t(`sanctions.kind.${card.kind}`))} · ${e(
            card.team === 'us' ? teamName : match.opponent,
          )} — ${e(who(card))}</td><td>${e(
            t('sanctions.at', { n: card.setIndex + 1, score: `${card.score.us}–${card.score.them}` }),
          )}</td></tr>`,
      )
      .join('')}
  </tbody></table>`
      : ''
  }

  ${match.notes ? `<h2>${e(t('matches.notes'))}</h2><div class="notes">${e(match.notes)}</div>` : ''}

  <footer>${e(t('report.generated'))}</footer>
</body>
</html>`;
};
