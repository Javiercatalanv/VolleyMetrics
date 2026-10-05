import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { teamForm, type Form } from '@/lib/stats';
import type { Match } from '@/types';

import { Badge } from './ui/feedback';
import { Text } from './ui/text';

/**
 * The last results as a row of W / L / D badges, newest first, and the run the
 * latest one belongs to. The letter carries the result, the colour only backs it up.
 */
export function FormStrip({
  matches,
  style,
}: {
  matches: Match[];
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const form: Form = teamForm(matches);
  if (form.results.length === 0) return null;

  const letter = (result: Form['results'][number]) => t(`matches.${result}`).charAt(0).toUpperCase();
  const streak = form.streak && form.streak.length >= 2 ? form.streak : null;

  return (
    <View
      accessible
      accessibilityLabel={`${t('form.title')}: ${form.results.map((r) => t(`matches.${r}`)).join(', ')}`}
      style={[styles.wrap, style]}>
      <View style={styles.row}>
        {form.results.map((result, index) => (
          <Badge key={index} label={letter(result)} tone={result} />
        ))}
      </View>
      {streak ? (
        <Text variant="caption" color="textSecondary">
          {t(`form.streak.${streak.result}`, { count: streak.length })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
});
