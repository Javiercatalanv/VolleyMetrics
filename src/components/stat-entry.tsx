import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { positionLabels } from '@/lib/positions';
import { points } from '@/lib/stats';
import type { PlayerMatchStat, Player, StatKey } from '@/types';

import { Jersey } from './jersey';
import { Stepper } from './ui/fields';
import { Card } from './ui/surfaces';
import { Text } from './ui/text';

/** Grouped the way a scoresheet is read, so entry follows the rally. */
const GROUPS: { titleKey: 'stat.kills' | 'stat.aces' | 'stat.blocks'; keys: StatKey[] }[] = [
  { titleKey: 'stat.kills', keys: ['kills', 'tips', 'blockOuts', 'attackErrors', 'attackAttempts'] },
  { titleKey: 'stat.aces', keys: ['serves', 'aces', 'serveErrors'] },
  {
    titleKey: 'stat.blocks',
    keys: [
      'blocks',
      'digs',
      'assists',
      'setErrors',
      'receptions',
      'receptionPerfect',
      'receptionPositive',
      'receptionOk',
      'receptionNegative',
      'receptionOver',
      'receptionErrors',
      'faults',
    ],
  },
];

export function StatEntry({
  player,
  stat,
  played,
  expanded,
  onToggleExpanded,
  onTogglePlayed,
  onChange,
}: {
  player: Player;
  stat: PlayerMatchStat;
  played: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onTogglePlayed: (played: boolean) => void;
  onChange: (key: StatKey, value: number) => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();


  return (
    <Card padded={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${player.number} ${player.name}, ${t('stat.points')} ${points(stat)}`}
        accessibilityHint={expanded ? t('common.close') : t('matches.selectPlayers')}
        onPress={onToggleExpanded}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}>
        <Jersey number={player.number} size={40} tone={played ? 'primary' : 'default'} />
        <View style={styles.headerText}>
          <Text variant="subheading" numberOfLines={1}>
            {player.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {positionLabels(t, player.positions, true)} · {t('stat.points')} {points(stat)}
          </Text>
        </View>
        <Switch
          value={played}
          onValueChange={onTogglePlayed}
          accessibilityLabel={`${t('matches.played')} — ${player.name}`}
          trackColor={{ true: colors.primary, false: colors.borderStrong }}
          thumbColor={colors.surface}
        />
        {expanded ? (
          <ChevronUp size={IconSize.md} color={colors.textMuted} />
        ) : (
          <ChevronDown size={IconSize.md} color={colors.textMuted} />
        )}
      </Pressable>

      {/* Progressive disclosure: ten steppers per player would bury the list. */}
      {expanded ? (
        <View style={[styles.body, { borderTopColor: colors.border }]}>
          {GROUPS.map((group) => (
            <View key={group.titleKey} style={styles.group}>
              {group.keys.map((key) => (
                <View key={key} style={styles.statRow}>
                  <Text variant="label" color="textSecondary" style={styles.statLabel} numberOfLines={2}>
                    {t(`stat.${key}`)}
                  </Text>
                  <Stepper
                    label={`${t(`stat.${key}`)} — ${player.name}`}
                    value={stat[key]}
                    onChange={(value) => onChange(key, value)}
                  />
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    minHeight: 64,
  },
  headerText: { flex: 1, gap: 1 },
  pressed: { opacity: 0.7 },
  body: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.lg },
  group: { gap: Spacing.sm },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  statLabel: { flex: 1 },
});
