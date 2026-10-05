import { StyleSheet, View } from 'react-native';

import { Fonts, Radius } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from './ui/text';

/**
 * The jersey number is the fastest way to identify a player on a scoresheet, so
 * it gets the strongest visual weight in every list.
 */
export function Jersey({
  number,
  size = 48,
  tone = 'default',
}: {
  number: number;
  size?: number;
  tone?: 'default' | 'primary' | 'accent';
}) {
  const colors = useColors();
  const tones = {
    default: { bg: colors.surfaceAlt, fg: colors.text },
    primary: { bg: colors.primary, fg: colors.onPrimary },
    accent: { bg: colors.accent, fg: colors.onAccent },
  } as const;
  const t = tones[tone];

  return (
    <View
      // The number is already in the row's accessibility label; skip the duplicate.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.jersey,
        { width: size, height: size, borderRadius: Radius.md, backgroundColor: t.bg },
      ]}>
      <Text
        style={[styles.number, { color: t.fg, fontSize: size * 0.5, lineHeight: size * 0.56 }]}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {number}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  jersey: { alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: Fonts.display, fontVariant: ['tabular-nums'] },
});
