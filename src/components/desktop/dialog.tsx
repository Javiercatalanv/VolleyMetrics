import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { DButton, T } from './ui';

/**
 * A form over the page it belongs to: on a computer the page behind stays in
 * view instead of being swapped for the form. Esc, ✕ and a click outside close it.
 */
export function Dialog({
  title,
  width = 560,
  onClose,
  children,
}: {
  title: string;
  width?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View
          accessibilityLabel={title}
          style={[
            styles.card,
            { maxWidth: width, backgroundColor: colors.background, borderColor: colors.border },
          ]}>
          <View style={[styles.head, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <T size={24} weight="display" accessibilityRole="header" numberOfLines={1} style={styles.flex}>
              {title}
            </T>
            <DButton label={t('common.close')} icon={X} iconOnly variant="plain" onPress={onClose} />
          </View>
          <View style={styles.content}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    // As tall as its form, up to the window; past that the form scrolls inside.
    maxHeight: '100%',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 56,
    paddingLeft: 24,
    paddingRight: 14,
    borderBottomWidth: 1,
  },
  flex: { flex: 1, minWidth: 0 },
  content: { flexShrink: 1, minHeight: 0 },
});
