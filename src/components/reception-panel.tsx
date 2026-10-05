import * as Haptics from 'expo-haptics';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { GRADES } from '@/lib/reception';
import { SCORE_VALUES } from '@/lib/stats';
import type { LivePoint, Player, Reception, ReceptionGrade } from '@/types';

import { PlayerChips } from './player-chips';
import { Card, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

/** Each grade's symbol, as coaches write it. */
export const GRADE_SYMBOL: Record<ReceptionGrade, string> = {
  perfect: '#',
  positive: '+',
  negative: '−',
};

const VALUE: Record<ReceptionGrade, number> = {
  perfect: SCORE_VALUES.receptionPerfect,
  positive: SCORE_VALUES.receptionPositive,
  negative: SCORE_VALUES.receptionNegative,
};

/**
 * Grading our reception of their serve in the rally just played: doble
 * positiva, positiva or negativa, and who received it — on court only.
 */
export function ReceptionPanel({
  point,
  players,
  liberoId,
  onGrade,
  style,
}: {
  /** The rally they served. */
  point: LivePoint;
  players: Player[];
  liberoId?: string;
  onGrade: (reception: Reception) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const reception = point.reception ?? {};
  const named = reception.playerId ? players.find((p) => p.id === reception.playerId) : undefined;

  // An ace naming the receiver is that reception's error already: nothing left to grade.
  const aceBy =
    point.team === 'them' && point.cause === 'theirAce' && point.playerId
      ? players.find((p) => p.id === point.playerId)
      : undefined;

  return (
    <View style={style}>
      <SectionHeader title={t('reception.title')} hint={t('reception.help')} />
      <Card tone="flat" style={styles.card}>
        {aceBy ? (
          <Text variant="bodyStrong" color="textSecondary">
            {t('reception.ace', { number: aceBy.number })}
          </Text>
        ) : (
          <>
            <View style={styles.grades}>
              {GRADES.map((grade) => {
                const selected = reception.grade === grade;
                return (
                  <Pressable
                    key={grade}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${t(`reception.grade.${grade}`)}, ${VALUE[grade] > 0 ? '+' : ''}${VALUE[grade]}`}
                    accessibilityHint={t(`reception.gradeHelp.${grade}`)}
                    onPress={() => {
                      if (Platform.OS !== 'web') Haptics.selectionAsync();
                      // Tapping the grade already chosen clears it.
                      onGrade({ ...reception, grade: selected ? undefined : grade });
                    }}
                    style={({ pressed }) => [
                      styles.grade,
                      {
                        backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={[styles.symbol, { color: selected ? colors.onPrimary : colors.text }]}>
                      {GRADE_SYMBOL[grade]}
                    </Text>
                    <Text
                      variant="label"
                      numberOfLines={1}
                      style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
                      {t(`reception.grade.${grade}`)}
                    </Text>
                    <Text
                      variant="caption"
                      style={{ color: selected ? colors.onPrimary : colors.textMuted }}>
                      {VALUE[grade] > 0 ? `+${VALUE[grade]}` : VALUE[grade]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.who}>
              <Text variant="label" color="textMuted">
                {t('reception.who')}
              </Text>
              <PlayerChips
                players={players}
                selectedId={reception.playerId}
                liberoId={liberoId}
                onPress={(player) =>
                  onGrade({
                    ...reception,
                    playerId: player.id === reception.playerId ? undefined : player.id,
                  })
                }
              />
            </View>

            <Text variant="caption" color={reception.grade && named ? 'primaryTint' : 'textMuted'}>
              {reception.grade && named
                ? t('reception.summary', {
                    grade: t(`reception.grade.${reception.grade}`),
                    number: named.number,
                    name: named.name,
                  })
                : reception.grade
                  ? t('reception.pickWho')
                  : t('reception.help')}
            </Text>
          </>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  grades: { flexDirection: 'row', gap: Spacing.sm },
  grade: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    minHeight: TouchTarget + 28,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  symbol: { fontFamily: Fonts.display, fontSize: 24, lineHeight: 28 },
  who: { gap: Spacing.sm },
  pressed: { opacity: 0.7 },
});
