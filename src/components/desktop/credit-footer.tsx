import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/** Height of a sidebar item, so the footer matches Settings above it. */
const HEIGHT = 36;

/** The desktop window's footer, under the sidebar and the page alike. */
export function CreditFooter() {
  const colors = useColors();
  const { t } = useTranslation();

  return (
    <View style={[styles.footer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text variant="caption" color="textMuted">
        {t('desktop.credit')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    height: HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
