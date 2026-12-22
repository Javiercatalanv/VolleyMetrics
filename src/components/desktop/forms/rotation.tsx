import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useRotationForm } from '@/hooks/forms/use-rotation-form';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { hasAnyone, emptyLineup, type Side } from '@/lib/rotation';
import type { LiveMatch } from '@/types';

import { DButton, Segmented, T, Title } from '../ui';
import { HalfCourt, LineupEditor, Net } from './lineup';
import { Callout, FormDialog, Labeled, Rules } from './parts';

/** Where both teams stand in the current set, ours by name and theirs by number. */
export function DesktopRotationForm({ live }: { live: LiveMatch }) {
  const colors = useColors();
  const { t } = useTranslation();
  const form = useRotationForm(live);
  const { lineup, knownServer, serving } = form;
  const teamName = (side: Side) => (side === 'us' ? t('matches.us') : live.opponent);

  return (
    <FormDialog onSave={form.save} error={form.error} bodyStyle={styles.columns}>
      <Stack.Screen options={{ title: t('rotation.setTitle', { n: form.setIndex + 1 }) }} />
      <View style={styles.ours}>
        <View style={styles.titleRow}>
          <Title>{t('rotation.ourLineup')}</Title>
          <DButton
            label={t('desktop.live.clear')}
            small
            disabled={!hasAnyone(lineup.us)}
            onPress={() => lineup.setUs(emptyLineup())}
          />
        </View>
        <LineupEditor
          lineup={lineup}
          roster={form.roster}
          playerById={form.playerById}
          serving={serving === 'us'}
          onChange={form.clearError}
        />
      </View>
      <View style={[styles.rest, { borderColor: colors.border }]}>
        {knownServer ? (
          <Callout>{`${t('rotation.servingKnown', { team: teamName(knownServer) })} ${t('rotation.midSet')}`}</Callout>
        ) : (
          <Labeled label={t('rotation.whoServes')}>
            <Segmented<Side>
              stretch
              label={t('rotation.whoServes')}
              value={form.pickedServer}
              onChange={form.setPickedServer}
              options={(['us', 'them'] as const).map((side) => ({ value: side, label: teamName(side) }))}
            />
          </Labeled>
        )}
        <View style={styles.theirs}>
          <Title>{t('rotation.theirLineup')}</Title>
          <Net />
          <HalfCourt
            cell={(position) => {
              const serves = serving === 'them' && position === 1;
              return (
                <View
                  key={position}
                  style={[styles.cell, { backgroundColor: serves ? colors.primary : colors.surfaceAlt }]}>
                  <T size={11} tint={serves ? colors.onBoardMuted : colors.textSecondary}>
                    {position}
                  </T>
                  <input
                    inputMode="numeric"
                    aria-label={`${live.opponent}, ${t('rotation.position', { n: position })}`}
                    placeholder="—"
                    value={form.them[position - 1] ?? ''}
                    onChange={(event) => {
                      form.setTheirs(position - 1, event.currentTarget.value);
                      form.clearError();
                    }}
                    style={{
                      width: '100%',
                      height: 34,
                      minWidth: 0,
                      boxSizing: 'border-box',
                      outlineColor: colors.primary,
                      padding: 0,
                      textAlign: 'center',
                      borderRadius: 6,
                      border: `1px solid ${colors.borderStrong}`,
                      background: colors.surface,
                      color: colors.text,
                      fontFamily: Fonts.display,
                      fontSize: 20,
                    }}
                  />
                </View>
              );
            }}
          />
        </View>
        <Rules title={t('rotation.rules')}>{`${t('rotation.howItWorks')} ${t('rotation.liberoNote')}`}</Rules>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: 24 },
  ours: { flex: 1.45, minWidth: 0, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rest: { flex: 1, minWidth: 0, gap: 18, paddingLeft: 24, borderLeftWidth: 1 },
  theirs: { gap: 10 },
  cell: { flex: 1, minWidth: 0, padding: 8, gap: 6 },
});
