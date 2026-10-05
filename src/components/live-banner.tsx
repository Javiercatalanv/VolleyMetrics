import { useRouter } from 'expo-router';
import { Radio } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { currentScore, currentSetIndex, liveBelongsTo, setsWon } from '@/lib/live';
import { useLiveStore } from '@/store/useLiveStore';
import { useActiveCategory } from '@/store/useTeamStore';

import { Text } from './ui/text';

/** Shown wherever a match in progress should be one tap away — in its own category only. */
export function LiveBanner() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const live = useLiveStore((s) => s.live);
  const category = useActiveCategory();

  if (!live || !category || !liveBelongsTo(live, category.id)) return null;

  const score = currentScore(live);
  const sets = setsWon(live);
  const setNumber = currentSetIndex(live) + 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('live.inProgress')}: ${t('common.vs')} ${live.opponent}, ${t('live.setN', { n: setNumber })}, ${score.us}-${score.them}. ${t('live.resume')}`}
      onPress={() => router.push('/match/live')}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: colors.primary },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.dot, { backgroundColor: colors.onPrimary }]}>
        <Radio size={IconSize.sm} color={colors.primary} strokeWidth={2.5} />
      </View>

      <View style={styles.text}>
        <Text variant="caption" uppercase style={{ color: colors.onPrimary, opacity: 0.85 }}>
          {t('live.inProgress')}
        </Text>
        <Text variant="subheading" numberOfLines={1} style={{ color: colors.onPrimary }}>
          {t('common.vs')} {live.opponent}
        </Text>
        <Text variant="caption" style={{ color: colors.onPrimary, opacity: 0.85 }}>
          {t('live.setN', { n: setNumber })} · {t('live.setsLabel')} {sets.us}–{sets.them}
        </Text>
      </View>

      <Text variant="stat" style={[styles.score, { color: colors.onPrimary }]}>
        {score.us}–{score.them}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    marginBottom: Spacing.lg,
  },
  dot: { width: 28, height: 28, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 1 },
  score: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.85 },
});
