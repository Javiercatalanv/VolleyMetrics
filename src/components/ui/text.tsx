import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { FontSize, Fonts, type ColorName } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'jersey'
  | 'stat';

/**
 * Condensed Barlow carries anything numeric or headline-sized; regular Barlow
 * carries prose. Numeric variants use tabular figures so columns never jitter.
 */
const VARIANTS: Record<TextVariant, TextStyle> = {
  display: { fontFamily: Fonts.display, fontSize: FontSize.display, lineHeight: 40, letterSpacing: 0.2 },
  title: { fontFamily: Fonts.display, fontSize: FontSize.xxl, lineHeight: 32, letterSpacing: 0.2 },
  heading: { fontFamily: Fonts.display, fontSize: FontSize.xl, lineHeight: 26, letterSpacing: 0.2 },
  subheading: { fontFamily: Fonts.bodySemiBold, fontSize: FontSize.md, lineHeight: 22 },
  body: { fontFamily: Fonts.body, fontSize: FontSize.md, lineHeight: 24 },
  bodyStrong: { fontFamily: Fonts.bodySemiBold, fontSize: FontSize.md, lineHeight: 24 },
  label: { fontFamily: Fonts.bodyMedium, fontSize: FontSize.sm, lineHeight: 20 },
  caption: { fontFamily: Fonts.body, fontSize: FontSize.xs, lineHeight: 18 },
  jersey: {
    fontFamily: Fonts.display,
    fontSize: FontSize.jersey,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
  },
  stat: {
    fontFamily: Fonts.display,
    fontSize: FontSize.xxl,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: ColorName;
  /** Small-caps-style section eyebrow. */
  uppercase?: boolean;
}

export function Text({
  variant = 'body',
  color = 'text',
  uppercase,
  style,
  ...rest
}: TextProps) {
  const colors = useColors();
  return (
    <RNText
      {...rest}
      style={[
        VARIANTS[variant],
        { color: colors[color] },
        uppercase && { textTransform: 'uppercase', letterSpacing: 0.8 },
        style,
      ]}
    />
  );
}
