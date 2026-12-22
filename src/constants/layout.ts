import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from './theme';

/** Caps text measure on tablets so paragraphs stay readable. */
export const MaxContentWidth = 620;

/** The measure for screens laid out in two columns once there is room. */
export const WideContentWidth = 1080;

/** On a computer: the measure of pages beside the sidebar. */
export const DesktopContentWidth = 1240;

/**
 * The forms, by route, and how wide each opens on a computer, where it is a
 * dialog over the page: two columns where they have them.
 */
export const DIALOG_WIDTH: Record<string, number | undefined> = {
  'match/live-setup': 920,
  'match/rotation-setup': 920,
  'match/substitution': 860,
  'match/sanction': 900,
  'match/edit': 1180,
  'match/share': 780,
  'player/edit': 600,
  'player/measure': 560,
  'category/edit': 520,
  settings: 560,
};

/** From this window width the Mac and web get the desktop layout; narrower, the phone's. */
const DESKTOP_MIN_WIDTH = 760;

/**
 * True on a computer with room for it: the pages in `components/desktop`, with a
 * sidebar instead of the dock, lists beside their details and forms in dialogs.
 * Follows the window as it is resized.
 */
export function useDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN_WIDTH;
}

/** From this width two columns fit side by side: a phone on its side, or a tablet. */
const WIDE_LAYOUT_MIN_WIDTH = 700;

/** True when the screen is wide enough for two columns. Follows rotation live. */
export function useWideLayout() {
  return useWindowDimensions().width >= WIDE_LAYOUT_MIN_WIDTH;
}

/** True while the screen is wider than tall: a phone or tablet on its side. Follows rotation live. */
export function useLandscape() {
  const { width, height } = useWindowDimensions();
  return width > height;
}

/**
 * True on a short screen: a phone on its side. Big tap targets shrink a little
 * there, so the essentials fit without scrolling.
 */
export function useShortScreen() {
  return useWindowDimensions().height < 500;
}

/**
 * Horizontal padding for screen content. On its side a phone's notch or camera
 * cutout moves to the left or right edge; the same inset on both sides clears it
 * and keeps centred content centred.
 */
export function useSidePadding() {
  const insets = useSafeAreaInsets();
  return Spacing.lg + Math.max(insets.left, insets.right);
}

/** Height of the floating dock. */
export const DockHeight = 64;
/** Wide enough for five labels, narrow enough to read as a dock on tablets. */
export const DockMaxWidth = 440;

/**
 * Distance from the screen bottom to the dock's bottom edge. It tucks slightly
 * into the home-indicator area, the way iOS floats its own bars; devices with no
 * indicator still get a little air underneath.
 */
export function useDockBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom - Spacing.sm, Spacing.md);
}

/** Distance from the screen bottom to the dock's top edge. There is no dock on a computer. */
export function useDockTop() {
  const bottom = useDockBottom();
  return useDesktop() ? 0 : bottom + DockHeight;
}

/** Bottom padding for tab-screen content, so the last row scrolls clear of the dock. */
export function useDockInset() {
  return useDockTop() + Spacing.lg;
}
