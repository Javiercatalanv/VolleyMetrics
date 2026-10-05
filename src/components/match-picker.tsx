import { Check } from 'lucide-react-native';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth } from '@/constants/layout';
import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatSets } from '@/lib/format';
import { matchResult, setsLost, setsWon } from '@/lib/stats';
import type { Match } from '@/types';

import { Button } from './ui/button';
import { Badge } from './ui/feedback';
import { Text } from './ui/text';

/**
 * Bottom sheet listing matches to pick one from, newest first, with a way to
 * pick none. Scrolls, since a season has more matches than fit on a screen.
 */
export function MatchPicker({
  visible,
  title,
  matches,
  selectedId,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  matches: Match[];
  selectedId?: string;
  /** The picked match's id, or undefined for "no match". */
  onPick: (matchId: string | undefined) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, formatDate } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        onPress={onClose}
        style={[styles.backdrop, { backgroundColor: colors.scrim }]}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            paddingBottom: insets.bottom + Spacing.lg,
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
        <Text variant="heading" accessibilityRole="header" style={styles.pad}>
          {title}
        </Text>

        <FlatList
          data={matches}
          keyExtractor={(m) => m.id}
          style={styles.list}
          contentContainerStyle={[styles.pad, styles.items]}
          ListEmptyComponent={
            <Text variant="body" color="textMuted">
              {t('videos.noMatches')}
            </Text>
          }
          renderItem={({ item }) => {
            const result = matchResult(item);
            const selected = item.id === selectedId;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${formatDate(item.date, 'long')}, ${t('common.vs')} ${item.opponent}`}
                onPress={() => {
                  onClose();
                  onPick(item.id);
                }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <View style={styles.optionText}>
                  <Text variant="caption" color="textMuted">
                    {formatDate(item.date)}
                  </Text>
                  <Text variant="subheading" numberOfLines={1}>
                    {t('common.vs')} {item.opponent}
                  </Text>
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {formatSets(item.sets)}
                  </Text>
                </View>
                <Badge
                  label={`${t(`matches.${result}`)} ${setsWon(item)}-${setsLost(item)}`}
                  tone={result}
                />
                {selected ? <Check size={IconSize.md} color={colors.primaryTint} /> : null}
              </Pressable>
            );
          }}
        />

        <View style={styles.pad}>
          {selectedId ? (
            <Button
              label={t('videos.unlink')}
              variant="secondary"
              fullWidth
              onPress={() => {
                onClose();
                onPick(undefined);
              }}
            />
          ) : null}
          <Button label={t('common.cancel')} variant="ghost" fullWidth onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.sm,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.sm },
  pad: { paddingHorizontal: Spacing.lg },
  list: { flexGrow: 0 },
  items: { gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + 12,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  optionText: { flex: 1, gap: 1 },
  pressed: { opacity: 0.7 },
});
