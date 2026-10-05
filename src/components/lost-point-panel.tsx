import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { OUR_ERRORS, THEIR_PLAY, causeNamesPlayer } from '@/lib/stats';
import type { LivePoint, LossCause, Player } from '@/types';

import { PlayerChips } from './player-chips';
import { Card } from './ui/surfaces';
import { Text } from './ui/text';

/** What to ask about the player, depending on the cause. */
const WHO: Partial<Record<LossCause, TranslationKey>> = {
  theirBlock: 'live.who.theirBlock',
  theirAce: 'live.who.theirAce',
  serveError: 'live.who.serveError',
};

/**
 * Why the opponent won their last point: their own play, or one of our errors
 * — and, when the cause belongs to a player, which of ours it was.
 */
export function LostPointPanel({
  point,
  players,
  liberoId,
  server,
  onExplain,
}: {
  /** The opponent's last point in the set; undefined before they score. */
  point: LivePoint | undefined;
  /** Who can be named: our players on court. */
  players: Player[];
  liberoId?: string;
  /** Our player who served that rally, if we did: a serve error is theirs. */
  server?: string;
  onExplain: (cause: LossCause, playerId?: string) => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();

  const named = point?.playerId ? players.find((p) => p.id === point.playerId) : undefined;
  const cause = point?.cause;

  const pickCause = (next: LossCause) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    // The player stays named when the cause changes (it's usually a correction),
    // and a serve error goes to whoever served.
    const playerId = !causeNamesPlayer(next)
      ? undefined
      : next === 'serveError'
        ? (server ?? point?.playerId)
        : point?.playerId;
    onExplain(next, playerId);
  };

  const causeChips = (causes: LossCause[]) => (
    <View style={styles.chips}>
      {causes.map((option) => {
        const selected = cause === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: !point }}
            accessibilityLabel={t(`cause.${option}`)}
            accessibilityHint={t(`cause.help.${option}`)}
            disabled={!point}
            onPress={() => pickCause(option)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
              !point && styles.disabled,
              pressed && styles.pressed,
            ]}>
            <Text
              variant="label"
              numberOfLines={1}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {t(`cause.${option}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Card tone="flat" style={styles.card}>
      <Text variant="caption" color={cause ? 'primaryTint' : 'textMuted'}>
        {!point
          ? t('live.noTheirPointsYet')
          : cause
            ? t('live.lastLost', {
                cause: named
                  ? `${t(`cause.${cause}`)} · #${named.number} ${named.name}`
                  : t(`cause.${cause}`),
              })
            : t('live.lastLostUnexplained')}
      </Text>

      <View style={styles.group}>
        <Text variant="label" color="textMuted" uppercase>
          {t('live.group.theirPlay')}
        </Text>
        {causeChips(THEIR_PLAY)}
      </View>

      <View style={styles.group}>
        <Text variant="label" color="textMuted" uppercase>
          {t('live.group.ourErrors')}
        </Text>
        {/* A sanction's point is noted with the card itself, never picked here. */}
        {causeChips(OUR_ERRORS.filter((c) => c !== 'sanction'))}
      </View>

      {cause && causeNamesPlayer(cause) ? (
        <View style={styles.group}>
          <Text variant="label" color="textMuted">
            {t(WHO[cause] ?? 'live.who.error')}
          </Text>
          <PlayerChips
            players={players}
            selectedId={point?.playerId}
            liberoId={liberoId}
            // Tapping the one already named clears it.
            onPress={(player) =>
              onExplain(cause, player.id === point?.playerId ? undefined : player.id)
            }
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.lg },
  group: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    justifyContent: 'center',
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
