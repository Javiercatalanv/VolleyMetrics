// Verifies every foreground/background pair in the palette against WCAG AA,
// in both themes. Run it after any colour change: npm run check:contrast
import { readFileSync } from 'node:fs';

const src = readFileSync('src/constants/theme.ts', 'utf8');
const block = src.slice(src.indexOf('export const Colors'), src.indexOf('} as const;'));

const parse = (theme) => {
  const start = block.indexOf(`${theme}: {`);
  const chunk = block.slice(start, block.indexOf('},', start));
  return Object.fromEntries([...chunk.matchAll(/(\w+):\s*'(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1], m[2]]));
};

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [foreground, background, minimum, what it is]
const PAIRS = [
  ['text', 'background', 4.5, 'body text'],
  ['text', 'surface', 4.5, 'body text on cards'],
  ['textSecondary', 'surface', 4.5, 'secondary text'],
  ['textMuted', 'surface', 4.5, 'muted text'],
  ['textSecondary', 'surfaceAlt', 4.5, 'secondary on inputs'],
  ['textMuted', 'surfaceAlt', 4.5, 'muted on inputs'],
  ['onPrimary', 'primary', 4.5, 'button label'],
  ['primaryTint', 'background', 4.5, 'brand text'],
  ['primaryTint', 'surface', 4.5, 'brand text on cards'],
  ['primary', 'background', 3.0, 'brand fill/glyph'],
  ['onAccent', 'accent', 4.5, 'accent jersey number'],
  ['accentTint', 'accentSoft', 4.5, 'accent badge text'],
  ['win', 'winSoft', 4.5, 'win badge'],
  ['loss', 'lossSoft', 4.5, 'loss badge'],
  ['win', 'surface', 4.5, 'win text'],
  ['loss', 'surface', 4.5, 'loss text'],
  ['textSecondary', 'surfaceSunken', 4.5, 'segmented control label'],
  ['onDanger', 'danger', 4.5, 'destructive button'],
  ['dangerTint', 'surface', 4.5, 'field error text'],
  ['dangerTint', 'surfaceAlt', 4.5, 'error text on inputs'],
  ['textMuted', 'surfaceSunken', 4.5, 'muted on sunken'],
  ['danger', 'surface', 3.0, 'error field border'],
  ['border', 'surface', 1.2, 'divider visibility'],
  ['cardYellowEdge', 'surface', 3.0, 'yellow card outline'],
  ['cardRed', 'surface', 3.0, 'red card'],
  ['onSidebar', 'sidebar', 4.5, 'desktop sidebar'],
  ['onSidebarMuted', 'sidebar', 4.5, 'desktop sidebar, muted'],
  ['onSidebarMuted', 'sidebarAlt', 4.5, 'desktop sidebar, hovered'],
  ['onBoard', 'boardThem', 4.5, 'desktop scoreboard, them'],
  ['onBoardMuted', 'boardThem', 4.5, 'desktop scoreboard, them, muted'],
  ['onBoardMuted', 'primary', 4.5, 'desktop scoreboard, us, muted'],
  ['text', 'selected', 4.5, 'picked row'],
  ['textSecondary', 'selected', 4.5, 'picked row, secondary'],
  ['onChart', 'chart2', 4.5, 'share label'],
  ['onChart', 'chart3', 4.5, 'share label'],
  ['onShade2', 'shade2', 4.5, 'second of a column'],
  ['onChartNeutral', 'chartNeutral', 4.5, 'share label, their play'],
  ['text', 'chartRest', 4.5, 'share label, rest'],
];

let failures = 0;
for (const theme of ['light', 'dark']) {
  const c = parse(theme);
  console.log(`\n=== ${theme} ===`);
  for (const [fg, bg, min, label] of PAIRS) {
    const r = ratio(c[fg], c[bg]);
    const ok = r >= min;
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(6)}:1  (min ${min})  ${fg} on ${bg} — ${label}`);
  }
}

// The welcome overlay is black in both themes regardless of palette.
console.log('\n=== welcome overlay (always black) ===');
for (const [fg, label] of [['#FFFFFF', 'LETUNY wordmark'], ['#C7C7CC', 'lead line (78% white ≈)'], ['#7C3AED', 'purple rule/seams']]) {
  const r = ratio(fg, '#000000');
  console.log(`${r >= 3 ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(6)}:1  ${label} on black`);
}

console.log(failures === 0 ? '\nAll contrast pairs pass.' : `\n${failures} FAILING PAIRS`);
process.exit(failures === 0 ? 0 : 1);
