/**
 * Design tokens for VolleyMetrics.
 *
 * Style direction: "Vibrant & Block-based" — bold athletic blocks, big condensed
 * numerals, purple and black. Light and dark are designed as a pair; every
 * foreground/background token below clears WCAG AA (4.5:1 for body text, 3:1 for
 * large text and UI glyphs) in its own theme, with the ratio noted where it is
 * close enough to matter.
 */

export const Colors = {
  light: {
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceAlt: '#F4F4F5',
    surfaceSunken: '#EDEDEF',

    text: '#18181B',
    textSecondary: '#52525B',
    textMuted: '#646B77',

    border: '#E4E4E7',
    borderStrong: '#D4D4D8',

    /** Brand fill — pair only with `onPrimary` (5.7:1). */
    primary: '#7C3AED',
    onPrimary: '#FFFFFF',
    /** Brand-coloured text/icons drawn straight on `background`/`surface` (7.1:1). */
    primaryTint: '#6D28D9',
    primarySoft: '#F5F3FF',

    /** Ink: the black half of the identity, used where purple would compete. */
    accent: '#18181B',
    onAccent: '#FFFFFF',
    accentTint: '#27272A',
    accentSoft: '#F4F4F5',

    win: '#15803D',
    winSoft: '#F0FDF4',
    loss: '#B91C1C',
    lossSoft: '#FEF2F2',

    /** Fill (white label, 4.8:1). Error *text* uses `dangerTint` instead. */
    danger: '#DC2626',
    onDanger: '#FFFFFF',
    dangerTint: '#B91C1C',

    /** The referee's cards. Yellow needs an edge to read on a light surface. */
    cardYellow: '#FACC15',
    cardYellowEdge: '#A16207',
    cardRed: '#DC2626',

    /** The desktop sidebar: ink in both themes, so it frames every page alike. */
    sidebar: '#18181B',
    sidebarAlt: '#27272A',
    sidebarBorder: '#3F3F46',
    onSidebar: '#FAFAFA',
    onSidebarMuted: '#A1A1AA',

    /** The opponent's half of the desktop scoreboard; ours is `primary`. */
    boardThem: '#27272A',
    onBoard: '#FFFFFF',
    onBoardMuted: '#F0EBFF',

    /** A picked row, one step stronger than `primarySoft`. */
    selected: '#EDE9FE',

    /** Shares of a whole and best-of-column shading, strongest first. */
    chart2: '#A78BFA',
    chart3: '#C4B5FD',
    onChart: '#18181B',
    /** Second of a column's best, between `primary` and `selected`. */
    shade2: '#C4B5FD',
    onShade2: '#18181B',
    chartNeutral: '#52525B',
    onChartNeutral: '#FFFFFF',
    chartRest: '#D4D4D8',

    scrim: 'rgba(0,0,0,0.45)',
    shadow: '#000000',
  },
  dark: {
    background: '#000000',
    surface: '#121215',
    surfaceAlt: '#1C1C21',
    surfaceSunken: '#0A0A0C',

    text: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textMuted: '#8E8E98',

    border: '#26262C',
    borderStrong: '#3A3A45',

    primary: '#7C3AED',
    onPrimary: '#FFFFFF',
    /** Lifted off the fill colour so purple text still clears AA on black (7.0:1). */
    primaryTint: '#A78BFA',
    primarySoft: '#1E1030',

    /** Ink inverts on black: the contrast note is what carries, not the hue. */
    accent: '#F4F4F5',
    onAccent: '#18181B',
    accentTint: '#E4E4E7',
    accentSoft: '#1C1C21',

    win: '#4ADE80',
    winSoft: '#06210F',
    loss: '#F87171',
    lossSoft: '#2A1416',

    danger: '#DC2626',
    onDanger: '#FFFFFF',
    dangerTint: '#F87171',

    cardYellow: '#FACC15',
    cardYellowEdge: '#FACC15',
    cardRed: '#EF4444',

    sidebar: '#0A0A0C',
    sidebarAlt: '#1C1C21',
    sidebarBorder: '#3A3A45',
    onSidebar: '#FAFAFA',
    onSidebarMuted: '#A1A1AA',

    boardThem: '#26262C',
    onBoard: '#FFFFFF',
    onBoardMuted: '#F0EBFF',

    selected: '#2E1A4D',

    chart2: '#A78BFA',
    chart3: '#DDD6FE',
    onChart: '#18181B',
    shade2: '#4C1D95',
    onShade2: '#FFFFFF',
    chartNeutral: '#A1A1AA',
    onChartNeutral: '#18181B',
    chartRest: '#3A3A45',

    scrim: 'rgba(0,0,0,0.65)',
    shadow: '#000000',
  },
} as const;

export type ColorName = keyof typeof Colors.light;
/** Widened so light and dark share one assignable shape. */
export type Palette = { [K in ColorName]: string };

/** Barlow Condensed carries headings and numerals; Barlow carries everything else. */
export const Fonts = {
  display: 'BarlowCondensed_700Bold',
  displayMedium: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemiBold: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
} as const;

/** 4pt rhythm. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  display: 36,
  jersey: 44,
} as const;

/** Icon sizes as tokens, so strokes and boxes stay on rhythm. */
export const IconSize = { sm: 16, md: 20, lg: 24, xl: 32 } as const;

/** Micro-interactions stay inside the 150-300ms band. */
export const Motion = { fast: 150, base: 220, slow: 300 } as const;

/** Minimum interactive box, per Apple HIG / Material. */
export const TouchTarget = 44;
