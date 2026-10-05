import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from './theme';

/** Caps text measure on tablets so paragraphs stay readable. */
export const MaxContentWidth = 620;

/** The measure for screens laid out in two columns once there is room. */
export const WideContentWidth = 1080;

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

/** Distance from the screen bottom to the dock's top edge. */
export function useDockTop() {
  return useDockBottom() + DockHeight;
}

/** Bottom padding for tab-screen content, so the last row scrolls clear of the dock. */
export function useDockInset() {
  return useDockTop() + Spacing.lg;
}
