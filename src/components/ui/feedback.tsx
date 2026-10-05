import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Button } from './button';
import { Text } from './text';

export function EmptyState({
  icon: Icon,
  title,
  body,
  actionLabel,
  onAction,
  actionIcon,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  actionLabel?: string;
  actionIcon?: LucideIcon;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
        <Icon size={IconSize.xl} color={colors.textMuted} strokeWidth={1.75} />
      </View>
      <Text variant="heading" style={styles.center}>
        {title}
      </Text>
      <Text variant="body" color="textSecondary" style={styles.center}>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} icon={actionIcon} onPress={onAction} style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

export type BadgeTone = 'win' | 'loss' | 'draw' | 'neutral' | 'primary' | 'accent';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const colors = useColors();

  const tones: Record<BadgeTone, { bg: string; fg: string }> = {
    win: { bg: colors.winSoft, fg: colors.win },
    loss: { bg: colors.lossSoft, fg: colors.loss },
    draw: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    primary: { bg: colors.primarySoft, fg: colors.primaryTint },
    accent: { bg: colors.accentSoft, fg: colors.accentTint },
  };
  const t = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text variant="caption" style={[styles.badgeText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  center: { textAlign: 'center' },
  emptyAction: { marginTop: Spacing.sm },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  badgeText: { fontWeight: '600', letterSpacing: 0.3 },
});
