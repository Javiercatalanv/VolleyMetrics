import { Stack } from 'expo-router';
import { ArrowLeftRight, ArrowRight, Undo2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useSubstitution } from '@/hooks/forms/use-substitution';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { currentSetIndex } from '@/lib/live';
import { anchorIndex, type RotationState } from '@/lib/rotation';
import { MAX_SUBSTITUTIONS } from '@/lib/substitutions';
import type { LiveMatch } from '@/types';

import { Num, T, Title } from '../ui';
import { HalfCourt, Net } from './lineup';
import { Callout, CheckRow, FormDialog, Rules } from './parts';

/** Who comes off on the left, who comes on on the right: two clicks and a third to confirm. */
export function DesktopSubstitution({ live, now }: { live: LiveMatch; now: RotationState }) {
  const colors = useColors();
  const { t } = useTranslation();
  const sub = useSubstitution(live, now);
  const { shown, playerById, outId, outPlayer, liberoPicked, options, chosen, forced, history } = sub;
  const { libero } = now;

  const cell = (position: number) => {
    const index = position - 1;
    const id = shown[index];
    const player = id ? playerById.get(id) : undefined;
    const isLibero = libero?.index === index;
    const on = isLibero ? liberoPicked : !!id && id === outId;
    const pair = id ? sub.pairs.get(id) : undefined;
    // Who a substitute is tied to: the only one who can replace them.
    const note =
      isLibero && libero
        ? t('rotation.liberoTag', { number: sub.numberOf(libero.replacing) })
        : pair?.role === 'substitute' && !pair.done
          ? t('subs.for', { number: sub.numberOf(pair.partner) })
          : ' ';
    return (
      <Pressable
        key={position}
        accessibilityRole="radio"
        accessibilityState={{ checked: on, disabled: !player }}
        accessibilityLabel={`${t('rotation.position', { n: position })}: ${player ? `${player.number} ${player.name}` : t('rotation.empty')}`}
        disabled={!player}
        onPress={() => sub.pickOut(index)}
        style={({ hovered }) => [
          styles.cell,
          { backgroundColor: on ? colors.primary : isLibero || hovered ? colors.selected : colors.surfaceAlt },
        ]}>
        <T size={11} tint={on ? colors.onBoardMuted : colors.textSecondary} style={styles.position}>
          {position}
        </T>
        <T size={30} weight="display" tint={on ? colors.onPrimary : player ? colors.text : colors.textMuted}>
          {player?.number ?? '—'}
        </T>
        <T size={12} weight="medium" tint={on ? colors.onPrimary : colors.text} numberOfLines={1}>
          {player?.name ?? ' '}
        </T>
        <T size={11} tint={on ? colors.onBoardMuted : colors.textSecondary} numberOfLines={1}>
          {note}
        </T>
      </Pressable>
    );
  };

  return (
    <FormDialog
      onSave={sub.confirm}
      saveIcon={ArrowLeftRight}
      saveDisabled={!chosen}
      saveLabel={
        chosen && outPlayer
          ? t('subs.confirm', { out: outPlayer.number, in: chosen.player.number })
          : t('desktop.live.sub')
      }
      danger={history.length > 0 ? { label: t('subs.undoLast'), icon: Undo2, onPress: sub.undoLast } : undefined}
      bodyStyle={styles.columns}>
      <Stack.Screen options={{ title: t('subs.title', { n: currentSetIndex(live) + 1 }) }} />

      <View style={styles.left}>
        <View style={styles.titleRow}>
          <Title>{t('subs.whoOff')}</Title>
          <T weight="semibold" color={sub.used >= MAX_SUBSTITUTIONS ? 'loss' : 'textSecondary'}>
            {t('desktop.live.subs', { used: sub.used, max: MAX_SUBSTITUTIONS })}
            {sub.exceptionalCount > 0 ? ` · ${t('subs.exceptionalCount', { count: sub.exceptionalCount })}` : ''}
          </T>
        </View>
        <Net />
        <HalfCourt cell={cell} />
        {sub.lineup.some((slot) => slot === null) ? (
          <T size={12} color="textMuted">
            {t('subs.incomplete')}
          </T>
        ) : null}
        {forced && outPlayer ? (
          <Callout strong>
            {t('subs.sentOff', {
              number: outPlayer.number,
              kind: sub.sentOffCard ? t(`sanctions.kind.${sub.sentOffCard.kind}`) : '',
            })}
          </Callout>
        ) : (
          <CheckRow label={t('subs.injury')} checked={sub.injury} onChange={sub.setInjury} />
        )}

        <View>
          <Title>{t('subs.history')}</Title>
          {history.length === 0 ? <T color="textMuted">{t('subs.historyEmpty')}</T> : null}
          {history.map((s) => (
            <View key={s.id} style={[styles.past, { borderColor: colors.border }]}>
              <Num>{sub.numberOf(s.out)}</Num>
              <ArrowRight size={14} color={colors.textMuted} />
              <Num>{sub.numberOf(s.in)}</Num>
              <T numberOfLines={1} style={styles.flex}>
                {playerById.get(s.in)?.name}
                {s.exceptional ? ` · ${t('subs.exceptional')}` : ''}
              </T>
              <T size={12} color="textMuted">
                {sub.scoreAt(anchorIndex(sub.points, s.afterPointId, s.afterCount))}
              </T>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.right, { borderColor: colors.border }]}>
        <Title>{t('subs.whoOn')}</Title>
        {liberoPicked && libero ? (
          <Callout>{t('subs.liberoSlot', { number: sub.numberOf(libero.replacing) })}</Callout>
        ) : !options || !outPlayer ? (
          <T color="textMuted">{t('desktop.form.pickOff')}</T>
        ) : (
          <>
            {options.blocked && !options.exceptional ? (
              <Callout>
                {[
                  sub.reason(options.blocked.reason, options.blocked.playerId),
                  !sub.injury && !forced && options.blocked.reason !== 'needsRally' ? t('subs.injuryHint') : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              </Callout>
            ) : null}
            {options.exceptional ? (
              <Callout strong>
                {t('subs.exceptionalNote', { max: MAX_SUBSTITUTIONS, number: outPlayer.number })}
              </Callout>
            ) : null}
            {sub.noneAtAll ? <Callout strong>{t('subs.incompleteTeam')}</Callout> : null}
            {sub.candidates.length === 0 ? <T color="textMuted">{t('subs.noBench')}</T> : null}
            <View accessibilityRole="radiogroup" accessibilityLabel={t('subs.whoOn')}>
              {sub.candidates.map(({ player, verdict }) => {
                const on = chosen?.player.id === player.id;
                // When one message above already says why nobody can come on, rows don't repeat it.
                const why =
                  !verdict.ok && (!options.blocked || options.exceptional)
                    ? sub.reason(verdict.reason, verdict.playerId)
                    : verdict.ok && verdict.exceptional
                      ? t('subs.exceptional')
                      : undefined;
                return (
                  <Pressable
                    key={player.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: !verdict.ok }}
                    accessibilityLabel={[`${player.number} ${player.name}`, why].filter(Boolean).join('. ')}
                    disabled={!verdict.ok}
                    onPress={() => sub.pickIn(player.id)}
                    style={({ hovered }) => [
                      styles.candidate,
                      { borderColor: colors.border },
                      on
                        ? { backgroundColor: colors.selected }
                        : verdict.ok && hovered && { backgroundColor: colors.surfaceAlt },
                    ]}>
                    <Num>{player.number}</Num>
                    <T weight="semibold" color={verdict.ok ? 'text' : 'textMuted'} numberOfLines={1} style={styles.flex}>
                      {player.name}
                    </T>
                    {why ? (
                      <T size={12} color="textMuted" numberOfLines={1} style={styles.why}>
                        {why}
                      </T>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        <Rules title={t('subs.rules')}>{t('subs.rulesBody', { max: MAX_SUBSTITUTIONS })}</Rules>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  columns: { flexDirection: 'row', gap: 24 },
  left: { flex: 1.1, minWidth: 0, gap: 12 },
  right: { flex: 1, minWidth: 0, gap: 12, paddingLeft: 24, borderLeftWidth: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cell: { flex: 1, minWidth: 0, height: 94, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  position: { position: 'absolute', top: 5, left: 7 },
  past: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, borderBottomWidth: 1 },
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  why: { flexShrink: 1 },
});
