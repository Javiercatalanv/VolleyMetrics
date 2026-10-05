// The shared match report: the numbers it tells, the file name it gets, and
// that nothing typed by people can break the page.
import assert from 'node:assert/strict';

import type { Translate } from '@/i18n';
import { translations } from '@/i18n/translations';
import { escapeHtml, matchFileName, matchReport, reportHtml } from '@/lib/report';
import { emptyStat, type Match, type Player } from '@/types';

// The real Spanish strings, filled in the way the app does.
const t: Translate = (key, params) =>
  (translations.es[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? `{${name}}`));

const player = (id: string, number: number, name: string): Player => ({
  id, categoryIds: ['c'], number, name, positions: ['outside'], active: true, createdAt: '',
});
const ana = player('ana', 7, 'Ana <Díaz>');
const beto = player('beto', 12, 'Beto & "Rafa"');
const playerById = new Map([ana, beto].map((p) => [p.id, p]));

const match: Match = {
  id: 'm', categoryId: 'c', opponent: 'Club <script>alert(1)</script>', date: '2026-09-20', venue: 'home',
  sets: [{ us: 25, them: 21 }, { us: 23, them: 25 }, { us: 25, them: 19 }, { us: 25, them: 17 }],
  stats: [
    { ...emptyStat('ana'), kills: 14, tips: 3, aces: 2, blocks: 1, attackAttempts: 35, attackErrors: 5, serveErrors: 2 },
    { ...emptyStat('beto'), kills: 9, blocks: 3, attackAttempts: 22, attackErrors: 3, faults: 1 },
    { ...emptyStat('gone'), kills: 4 }, // a player since deleted
  ],
  opponentErrors: 27,
  pointsLost: { theirAttack: 30, theirAce: 6, serveError: 9, netTouch: 2 },
  sanctions: [
    { team: 'them', kind: 'warning', setIndex: 0, member: 'coach', score: { us: 8, them: 6 } },
    { team: 'us', kind: 'expulsion', setIndex: 2, member: 'player', playerId: 'beto', score: { us: 20, them: 15 } },
  ],
  notes: 'Buen partido <b>',
  createdAt: '',
};

// --- the numbers
const report = matchReport(match, playerById);
assert.equal(report.result, 'win');
assert.deepEqual([report.setsWon, report.setsLost], [3, 1]);
assert.deepEqual(report.rows.map((r) => r.player.id), ['ana', 'beto'], 'top scorer first; deleted players left out');
assert.equal(report.rows[0].points, 14 + 3 + 2 + 1);
assert.equal(report.rows[0].errors, 5 + 2);
assert.equal(report.sources.opponentErrors, 27);
assert.equal(report.lost.theirAttack, 30);
assert.equal(report.lostUnrecorded, 82 - 47, 'their 82 points, 47 explained');

// --- the file name: both teams and the day, as people read them
assert.equal(
  matchFileName('Sub 18 Femenino', { ...match, opponent: 'Club Ñuñoa' }),
  'Sub 18 Femenino vs Club Ñuñoa (2026-09-20)',
  'accents and spaces stay as typed',
);
assert.equal(
  matchFileName('Sub18', { ...match, opponent: 'A/B: "Los Mejores"?' }),
  'Sub18 vs A B Los Mejores (2026-09-20)',
  'only what no phone allows in a file name is left out',
);
assert.ok(!matchFileName('Sub18', match).toLowerCase().includes('letuny'), 'no app name, just the teams');

// --- the page
const html = reportHtml(match, report, {
  t,
  locale: 'es-CL',
  formatDate: (iso) => iso,
  teamName: 'Sub18',
  playerById,
});
assert.ok(html.startsWith('<!doctype html>'));
assert.ok(html.includes('Informe del partido'));
assert.ok(html.includes('Ganado'), 'the result, in words');
assert.ok(html.includes('25</span> – <span class="">21'), 'each set');
assert.ok(html.includes('Origen de nuestros puntos') && html.includes('Origen de los puntos del rival'));
assert.ok(html.includes('Toque de red'), 'every cause recorded');
assert.ok(html.includes('Expulsión') && html.includes('#12 Beto &amp; &quot;Rafa&quot;'), 'the cards, and who got them');
assert.ok(html.includes('Hecho con VolleyMetrics'));
assert.ok(html.includes('<h2>Puntaje</h2>'), 'the score table');
assert.ok(html.includes('class="up">+19<'), 'Ana: 14 kills + 3 tips + 2 aces; her block doesn’t score');

// Whatever people typed stays text.
assert.ok(!html.includes('<script>'), 'no markup from the opponent’s name');
assert.ok(html.includes('Club &lt;script&gt;alert(1)&lt;/script&gt;'));
assert.ok(html.includes('Ana &lt;Díaz&gt;'));
assert.ok(html.includes('Buen partido &lt;b&gt;'));
assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');

// A match typed in with scores only still makes a clean page: no empty sections.
const bare = reportHtml({ ...match, stats: [], opponentErrors: undefined, pointsLost: undefined, sanctions: undefined, notes: undefined },
  matchReport({ ...match, stats: [], opponentErrors: undefined, pointsLost: undefined, sanctions: undefined }, playerById),
  { t, locale: 'es-CL', formatDate: (iso) => iso, teamName: 'Sub18', playerById });
assert.ok(!bare.includes('Estadísticas por jugador'));
assert.ok(!bare.includes('Origen de nuestros puntos'));
assert.ok(!bare.includes('Tarjetas'));

console.log('All report assertions passed.');
