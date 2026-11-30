import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDesktop } from '@/constants/layout';
import { Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * The frame for a choice that floats over the page: a sheet sliding up from
 * the bottom on a phone, a dialog in the middle of the window on a computer.
 * Either way the backdrop closes it, and so do Esc and the system back gesture.
 */
export function SheetModal({
  visible,
  onClose,
  style,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** The sheet's own look: background, padding, height. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const colors = useColors();
  const desktop = useDesktop();
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType={desktop ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={[styles.frame, desktop && [styles.centered, { backgroundColor: colors.scrim }]]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={desktop ? StyleSheet.absoluteFill : [styles.backdrop, { backgroundColor: colors.scrim }]}
        />
        <View style={[style, desktop ? styles.dialog : styles.sheet, { borderColor: colors.border }]}>
          {desktop ? null : <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />}
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl },
  backdrop: { flex: 1 },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
  },
  dialog: {
    maxWidth: 460,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.xl,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 12 },
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.sm },
});
