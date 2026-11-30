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
import type { TranslationKey } from '@/i18n/translations';
import { CODE_SLUG, RECEPTION_CODES, SERVE_CODES } from '@/lib/reception';
import { GRADE_STAT, SCORE_VALUES } from '@/lib/stats';
import type {
  LivePoint,
  Player,
  Reception,
  ReceptionEvaluation,
  ServeEvaluation,
} from '@/types';

import { PlayerChips } from './player-chips';
import { Card, SectionHeader } from './ui/surfaces';
import { Text } from './ui/text';

/** Each code as it's drawn: the minus a true minus sign. */
export const codeSymbol = (code: string) => (code === '-' ? '−' : code);

/** What each reception grade adds to the receiver's score. */
const VALUE = (code: ReceptionEvaluation) =>
  SCORE_VALUES[GRADE_STAT[code] as keyof typeof SCORE_VALUES] ?? 0;

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/** A row of grade buttons, one per code; tapping the one chosen clears it. */
function CodeButtons<C extends ReceptionEvaluation | ServeEvaluation>({
  codes,
  value,
  kind,
  caption,
  onChange,
}: {
  codes: C[];
  value: C | undefined;
  kind: 'reception' | 'serve';
  /** Small line under each label, like the points it's worth. */
  caption?: (code: C) => string;
  onChange: (code: C | undefined) => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.grades}>
      {codes.map((code) => {
        const selected = value === code;
        // Reception codes are all named; serve codes only short of an ace or an error.
        const name = t(`${kind}.grade.${CODE_SLUG[code]}` as TranslationKey);
        return (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${codeSymbol(code)} ${name}${caption ? `, ${caption(code)}` : ''}`}
            accessibilityHint={t(`${kind}.gradeHelp.${CODE_SLUG[code]}` as TranslationKey)}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onChange(selected ? undefined : code);
            }}
            style={({ pressed }) => [
              styles.grade,
              {
                backgroundColor: selected ? colors.primary : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.symbol, { color: selected ? colors.onPrimary : colors.text }]}>
              {codeSymbol(code)}
            </Text>
            <Text
              variant="label"
              numberOfLines={1}
              style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
              {name}
            </Text>
            {caption ? (
              <Text variant="caption" style={{ color: selected ? colors.onPrimary : colors.textMuted }}>
                {caption(code)}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Grading our reception of their serve in the rally just played, on the
 * six-code scale (# + ! − /; their ace is the =), and who received it — on
 * court only.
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
            <CodeButtons
              codes={RECEPTION_CODES}
              value={reception.evaluation}
              kind="reception"
              caption={(code) => signed(VALUE(code))}
              onChange={(evaluation) => onGrade({ ...reception, evaluation })}
            />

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

            <Text variant="caption" color={reception.evaluation && named ? 'primaryTint' : 'textMuted'}>
              {reception.evaluation && named
                ? t('reception.summary', {
                    grade: t(`reception.grade.${CODE_SLUG[reception.evaluation]}`),
                    number: named.number,
                    name: named.name,
                  })
                : reception.evaluation
                  ? t('reception.pickWho')
                  : t('reception.help')}
            </Text>
          </>
        )}
      </Card>
    </View>
  );
}

/**
 * Grading our serve in the rally just played. Optional: an ace or a serve
 * error already says how it went, and the server is whoever stood in position 1.
 */
export function ServePanel({
  point,
  server,
  onGrade,
  style,
}: {
  /** The rally we served. */
  point: LivePoint;
  server?: Player;
  onGrade: (evaluation: ServeEvaluation | undefined) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const decided =
    point.kind === 'ace' ? t('serve.ace') : point.cause === 'serveError' ? t('serve.error') : null;

  return (
    <View style={style}>
      <SectionHeader title={t('serve.title')} hint={t('serve.help')} />
      <Card tone="flat" style={styles.card}>
        {decided ? (
          <Text variant="bodyStrong" color="textSecondary">
            {decided}
          </Text>
        ) : (
          <CodeButtons codes={SERVE_CODES} value={point.serve} kind="serve" onChange={onGrade} />
        )}
        {server ? (
          <Text variant="caption" color="textMuted">
            {t('serve.by', { number: server.number, name: server.name })}
          </Text>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  grades: { flexDirection: 'row', gap: Spacing.xs },
  grade: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    minHeight: TouchTarget + 20,
    paddingVertical: Spacing.sm,
    paddingHorizontal: 2,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  symbol: { fontFamily: Fonts.display, fontSize: 24, lineHeight: 28 },
  who: { gap: Spacing.sm },
  pressed: { opacity: 0.7 },
});
