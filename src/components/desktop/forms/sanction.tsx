import { Stack } from 'expo-router';
import { RectangleVertical, Undo2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { SanctionCards } from '@/components/sanction-cards';
import { CHOICES, MEMBERS, useSanction } from '@/hooks/forms/use-sanction';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isMatchComplete } from '@/lib/live';
import { isDelay, nextDelay } from '@/lib/sanctions';
import type { LiveMatch, SanctionKind, SanctionedMember } from '@/types';

import { Input, Segmented, T, Title } from '../ui';
import { Callout, FormDialog, Labeled, Rules } from './parts';

/** The card on the left, who it is for on the right, and what it brings on every line. */
export function DesktopSanction({ live }: { live: LiveMatch }) {
  const colors = useColors();
  const { t } = useTranslation();
  const card = useSanction(live);
  const { team, choice, kind, open, history } = card;
  const name = (side: 'us' | 'them') => (side === 'us' ? t('matches.us') : live.opponent);

  return (
    <FormDialog
      onSave={card.confirm}
      saveIcon={RectangleVertical}
      saveDisabled={!card.ready}
      saveLabel={kind ? t('sanctions.confirm', { kind: t(`sanctions.kind.${kind}`) }) : t('desktop.live.card')}
      note={card.needsPlayer && choice ? t('sanctions.pickPlayer') : undefined}
      danger={
        history.length > 0 ? { label: t('sanctions.undoLast'), icon: Undo2, onPress: card.undoLast } : undefined
      }
      bodyStyle={styles.columns}>
      <Stack.Screen options={{ title: t('sanctions.title', { n: card.setIndex + 1 }) }} />

      <View style={styles.left}>
        {open ? null : (
          <Callout strong>{t(isMatchComplete(live) ? 'sanctions.matchOver' : 'sanctions.closeSetFirst')}</Callout>
        )}
        <Labeled label={t('sanctions.team')}>
          <Segmented<'us' | 'them'>
            stretch
            label={t('sanctions.team')}
            value={team}
            onChange={card.setTeam}
            options={(['us', 'them'] as const).map((side) => ({ value: side, label: name(side) }))}
          />
        </Labeled>
        <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={t('sanctions.what')}>
          <T weight="semibold">{t('sanctions.what')}</T>
          {CHOICES.map((option) => {
            const shown: SanctionKind = option === 'delay' ? nextDelay(live, team) : option;
            const blocked = option === 'warning' && card.yellowUsed;
            const on = choice === option;
            const title = t(`sanctions.kind.${option}`);
            const effect = blocked ? t('sanctions.warningUsed') : card.effect(option);
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: blocked || !open }}
                accessibilityLabel={`${title}, ${t(`sanctions.cards.${option}`)}. ${effect}`}
                disabled={blocked || !open}
                onPress={() => card.setChoice(option)}
                style={({ hovered }) => [
                  styles.choice,
                  {
                    borderColor: on ? colors.primary : colors.border,
                    backgroundColor: on ? colors.selected : hovered && !blocked && open ? colors.surfaceAlt : colors.surface,
                  },
                  (blocked || !open) && styles.disabled,
                ]}>
                <View style={styles.cards}>
                  <SanctionCards kind={shown} size={20} />
                </View>
                <View style={styles.flex}>
                  <T size={14} weight="semibold">
                    {title}
                    <T size={12} color="textMuted">
                      {'  '}
                      {t(`sanctions.cards.${option}`)}
                    </T>
                  </T>
                  <T size={12} color="textSecondary">
                    {effect}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.right, { borderColor: colors.border }]}>
        {choice === 'delay' ? null : (
          <View style={styles.who}>
            <T weight="semibold">{t('sanctions.who')}</T>
            <Segmented<SanctionedMember>
              stretch
              label={t('sanctions.who')}
              value={card.member}
              onChange={card.setMember}
              options={MEMBERS.map((m) => ({ value: m, label: t(`sanctions.member.${m}`) }))}
            />
            {card.member !== 'player' ? null : team === 'us' ? (
              <View style={styles.players}>
                {card.roster.map((player) => {
                  const on = player.id === card.playerId;
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${player.number} ${player.name}`}
                      onPress={() => card.togglePlayer(player.id)}
                      style={({ hovered }) => [
                        styles.player,
                        on
                          ? { backgroundColor: colors.primary, borderColor: colors.primary }
                          : { backgroundColor: hovered ? colors.surfaceAlt : colors.surface, borderColor: colors.borderStrong },
                      ]}>
                      <T size={18} weight="display" tint={on ? colors.onPrimary : colors.text} style={styles.number}>
                        {player.number}
                      </T>
                      <T weight="medium" tint={on ? colors.onPrimary : colors.text} numberOfLines={1} style={styles.flex}>
                        {player.name}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Labeled label={t('sanctions.theirNumber')} style={styles.theirNumber}>
                <Input label={t('sanctions.theirNumber')} placeholder="—" value={card.number} onChange={card.setNumber} />
              </Labeled>
            )}
            {card.record.length > 0 ? (
              <Callout>
                {t('sanctions.record', { cards: card.record.map((s) => t(`sanctions.kind.${s.kind}`)).join(', ') })}
              </Callout>
            ) : null}
          </View>
        )}
        <View>
          <Title>{t('sanctions.history')}</Title>
          {history.length === 0 ? <T color="textMuted">{t('sanctions.historyEmpty')}</T> : null}
          {history.map((s) => (
            <View key={s.id} style={[styles.past, { borderColor: colors.border }]}>
              <View style={styles.cards}>
                <SanctionCards kind={s.kind} size={16} />
              </View>
              <T numberOfLines={1} style={styles.flex}>
                {[name(s.team), isDelay(s.kind) ? t('sanctions.member.team') : card.who(s)].join(' · ')}
              </T>
              <T size={12} color="textMuted">
                {t('sanctions.at', { n: s.setIndex + 1, score: `${s.score.us}–${s.score.them}` })}
              </T>
            </View>
          ))}
        </View>
        <Rules title={t('sanctions.rules')}>{t('sanctions.rulesBody')}</Rules>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  columns: { flexDirection: 'row', gap: 24 },
  left: { flex: 1.1, minWidth: 0, gap: 16 },
  right: { flex: 1, minWidth: 0, gap: 18, paddingLeft: 24, borderLeftWidth: 1 },
  choices: { gap: 6 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 6,
  },
  cards: { width: 40, alignItems: 'center' },
  disabled: { opacity: 0.5 },
  who: { gap: 8 },
  players: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '49%',
    height: 34,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 6,
  },
  number: { width: 24 },
  theirNumber: { width: 200 },
  past: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, borderBottomWidth: 1 },
});
