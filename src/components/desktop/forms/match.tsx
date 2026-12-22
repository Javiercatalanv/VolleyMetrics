import { Stack, useRouter } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MAX_SETS, useMatchForm } from '@/hooks/forms/use-match-form';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { OUR_ERRORS, THEIR_PLAY, points } from '@/lib/stats';
import { useCategoryMatches } from '@/store/useTeamStore';
import type { LossCause, StatKey, Venue } from '@/types';

import { DButton, EmptyPane, Input, PlayerName, Segmented, T, Title } from '../ui';
import { CheckRow, CountInput, DateInput, FormDialog, Labeled, TextArea } from './parts';

/** The columns, grouped by skill as a scoresheet reads; the group says what a short heading can't. */
const GROUPS: { title: TranslationKey; columns: { key: StatKey; label: TranslationKey | string }[] }[] = [
  {
    title: 'desktop.src.attack',
    columns: [
      { key: 'kills', label: 'report.col.kills' },
      { key: 'tips', label: 'report.col.tips' },
      { key: 'blockOuts', label: 'report.col.blockOuts' },
      { key: 'attackErrors', label: 'report.col.errors' },
      { key: 'attackAttempts', label: 'desktop.form.attempts' },
    ],
  },
  {
    title: 'desktop.src.serve',
    columns: [
      { key: 'serves', label: 'skill.col.total' },
      { key: 'aces', label: 'report.col.aces' },
      { key: 'serveErrors', label: 'report.col.errors' },
    ],
  },
  {
    title: 'skill.reception',
    columns: [
      { key: 'receptions', label: 'skill.col.total' },
      { key: 'receptionPerfect', label: '#' },
      { key: 'receptionPositive', label: '+' },
      { key: 'receptionOk', label: '!' },
      { key: 'receptionNegative', label: '−' },
      { key: 'receptionOver', label: '/' },
      { key: 'receptionErrors', label: 'report.col.errors' },
    ],
  },
  {
    title: 'desktop.form.rest',
    columns: [
      { key: 'blocks', label: 'report.col.blocks' },
      { key: 'digs', label: 'report.col.digs' },
      { key: 'assists', label: 'report.col.assists' },
      { key: 'setErrors', label: 'desktop.form.setErrors' },
      { key: 'faults', label: 'desktop.form.faults' },
    ],
  },
];

const CELL = 42;
const isKey = (label: string): label is TranslationKey => label.includes('.');

/**
 * A finished match typed in from its scoresheet: the sets as a scoreboard and
 * every player's line as a row of a grid, instead of one player opened at a time.
 */
export function DesktopMatchForm() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const form = useMatchForm();
  const { existing, lineup, sets, errors } = form;
  const past = useCategoryMatches();
  const names = (values: (string | undefined)[]) => [...new Set(values.filter((v): v is string => !!v))].sort();
  const title = <Stack.Screen options={{ title: existing ? t('matches.edit') : t('matches.new') }} />;
  const notes = `${t('matches.notes')} (${t('common.optional')})`;
  const rival = form.opponent.trim() || t('matches.them');

  const recorded = useMemo(
    () => Object.values(form.pointsLost).reduce((sum: number, n) => sum + (n ?? 0), 0),
    [form.pointsLost],
  );
  const lostInSets = sets.reduce((sum, s) => sum + s.them, 0);

  if (lineup.length === 0) {
    return (
      <View style={{ backgroundColor: colors.surface }}>
        {title}
        <EmptyPane
          title={t('matches.noRoster')}
          body={t('matches.noRosterBody')}
          action={
            <DButton label={t('team.new')} icon={Plus} variant="primary" onPress={() => router.replace('/player/edit')} />
          }
        />
      </View>
    );
  }

  const causes = (heading: TranslationKey, list: LossCause[]) => (
    <View style={styles.flex}>
      <T size={12} weight="semibold" color="textMuted" style={styles.causeTitle}>
        {t(heading)}
      </T>
      {list.map((cause) => (
        <View key={cause} style={styles.cause}>
          <T numberOfLines={1} style={styles.flex}>
            {t(`cause.${cause}`)}
          </T>
          <CountInput
            label={t(`cause.${cause}`)}
            value={form.pointsLost[cause] ?? 0}
            max={99}
            onChange={(value) => form.setCause(cause, value)}
          />
        </View>
      ))}
    </View>
  );

  return (
    <FormDialog
      onSave={form.save}
      error={errors.opponent ?? errors.sets}
      danger={existing ? { label: t('common.delete'), onPress: form.confirmDelete } : undefined}
      note={t('desktop.form.keys')}>
      {title}
      <View style={styles.row}>
        <Labeled grow label={t('matches.competition')}>
          <Input
            label={t('matches.competition')}
            placeholder={t('common.optional')}
            value={form.competition}
            onChange={form.setCompetition}
            suggestions={names(past.map((m) => m.competition))}
          />
        </Labeled>
        <Labeled label={t('matches.opponent')} style={styles.wide}>
          <Input
            label={t('matches.opponent')}
            placeholder={t('matches.opponentPlaceholder')}
            value={form.opponent}
            onChange={form.setOpponent}
            suggestions={names(past.map((m) => m.opponent))}
            invalid={!!errors.opponent}
            autoFocus={!existing}
          />
        </Labeled>
        <Labeled grow label={t('matches.date')}>
          <DateInput label={t('matches.date')} value={form.date} onChange={form.setDate} />
        </Labeled>
        <Labeled label={t('matches.venue')} style={styles.wide}>
          <Segmented<Venue>
            stretch
            label={t('matches.venue')}
            value={form.venue}
            onChange={form.setVenue}
            options={(['home', 'away', 'neutral'] as const).map((v) => ({ value: v, label: t(`matches.venue.${v}`) }))}
          />
        </Labeled>
      </View>

      <View style={styles.board}>
        <View style={styles.teams}>
          <View style={styles.setHead}>
            <Title>{t('matches.sets')}</Title>
          </View>
          {[t('matches.us'), rival].map((name, index) => (
            <View key={index} style={styles.team}>
              <T size={14} weight="semibold" numberOfLines={1}>
                {name}
              </T>
            </View>
          ))}
        </View>
        {sets.map((set, index) => (
          <View key={index} style={styles.set}>
            <View style={styles.setHead}>
              <T size={12} weight="semibold" color="textMuted">
                {t('matches.set', { n: index + 1 })}
              </T>
              {sets.length > 1 ? (
                <DButton
                  label={t('matches.removeSet', { n: index + 1 })}
                  icon={X}
                  iconOnly
                  small
                  variant="plain"
                  onPress={() => form.removeSet(index)}
                  style={styles.remove}
                />
              ) : null}
            </View>
            {(['us', 'them'] as const).map((side) => (
              <CountInput
                key={side}
                big
                height={36}
                width="100%"
                label={`${t('matches.set', { n: index + 1 })}, ${side === 'us' ? t('matches.us') : rival}`}
                value={set[side]}
                max={99}
                onChange={(value) => form.setScore(index, side, value)}
              />
            ))}
          </View>
        ))}
        {sets.length < MAX_SETS ? (
          <DButton label={t('matches.addSet')} icon={Plus} onPress={form.addSet} style={styles.addSet} />
        ) : null}
      </View>

      <View>
        <Title>{t('matches.playerStats')}</Title>
        <ScrollView horizontal contentContainerStyle={styles.gridScroll}>
          <View style={styles.flex}>
            <View style={[styles.line, styles.groups]}>
              <View style={styles.lead} />
              {GROUPS.map((group) => (
                <View
                  key={group.title}
                  style={[styles.group, { width: group.columns.length * CELL, borderColor: colors.borderStrong }]}>
                  <T size={12} weight="semibold" color="textSecondary">
                    {t(group.title)}
                  </T>
                </View>
              ))}
            </View>
            <View style={[styles.line, styles.heads, { borderColor: colors.borderStrong }]}>
              <View style={styles.lead}>
                <T size={12} weight="semibold" color="textMuted" style={styles.played}>
                  {t('desktop.form.played')}
                </T>
                <T size={12} weight="semibold" color="textMuted" style={styles.flex}>
                  {t('desktop.player')}
                </T>
                <T size={12} weight="semibold" color="textMuted" style={styles.points}>
                  {t('report.col.points')}
                </T>
              </View>
              {GROUPS.map((group) => (
                <View key={group.title} style={styles.cells}>
                  {group.columns.map(({ key, label }) => (
                    <View key={key} style={styles.head} {...{ title: t(`stat.${key}`) }}>
                      <T size={12} weight="semibold" color="textMuted" numberOfLines={1}>
                        {isKey(label) ? t(label) : label}
                      </T>
                    </View>
                  ))}
                </View>
              ))}
            </View>
            {lineup.map((player, row) => {
              const stat = form.statOf(player.id);
              const played = form.playedIds.has(player.id);
              return (
                <View key={player.id} style={[styles.line, styles.player, { borderColor: colors.border }]}>
                  <View style={styles.lead}>
                    <View style={styles.played}>
                      <CheckRow
                        hideLabel
                        label={`${t('matches.played')}: ${player.name}`}
                        checked={played}
                        onChange={(on) => form.togglePlayed(player.id, on)}
                      />
                    </View>
                    <View style={[styles.flex, !played && styles.absent]}>
                      <PlayerName number={player.number} name={player.name} />
                    </View>
                    <T size={15} weight="semibold" color={points(stat) > 0 ? 'text' : 'textMuted'} style={styles.points}>
                      {points(stat)}
                    </T>
                  </View>
                  {GROUPS.map((group) => (
                    <View key={group.title} style={styles.cells}>
                      {group.columns.map(({ key }) => (
                        <CountInput
                          key={key}
                          cell={`${row}:${key}`}
                          width={CELL - 4}
                          label={`${t(`stat.${key}`)}: ${player.name}`}
                          value={stat[key]}
                          onChange={(value) => form.setStat(player.id, key, value)}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <View style={styles.bottom}>
        <View style={styles.flex}>
          <View style={styles.cause}>
            <T weight="semibold" style={styles.flex}>
              {t('stat.opponentErrors')}
            </T>
            <CountInput
              label={t('stat.opponentErrors')}
              value={form.opponentErrors}
              onChange={form.setOpponentErrors}
            />
          </View>
          <T size={12} color="textMuted" style={styles.help}>
            {t('stat.help.opponentErrors')}
          </T>
          <Labeled label={notes}>
            <TextArea
              label={notes}
              placeholder={t('matches.notesPlaceholder')}
              value={form.notes}
              onChange={form.setNotes}
              rows={5}
            />
          </Labeled>
        </View>
        <View style={styles.lost}>
          <View style={styles.lostTitle}>
            <Title>{t('matches.pointsLost')}</Title>
            <T size={12} color={recorded > lostInSets ? 'dangerTint' : 'textMuted'}>
              {t('desktop.form.recorded', { count: recorded, total: lostInSets })}
            </T>
          </View>
          <View style={styles.causes}>
            {causes('live.group.theirPlay', THEIR_PLAY)}
            {causes('live.group.ourErrors', OUR_ERRORS.slice(0, 4))}
            {causes('desktop.form.ourErrorsMore', OUR_ERRORS.slice(4))}
          </View>
        </View>
      </View>
    </FormDialog>
  );
}

const LEAD = 252;

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', gap: 12 },
  wide: { flex: 1.4 },
  board: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  teams: { width: 190, gap: 6 },
  team: { height: 36, justifyContent: 'center' },
  set: { width: 76, gap: 6 },
  setHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26 },
  remove: { width: 22, height: 22 },
  addSet: { height: 36, marginBottom: 0 },
  gridScroll: { flexGrow: 1 },
  line: { flexDirection: 'row' },
  groups: { height: 26, alignItems: 'flex-end' },
  group: { marginLeft: 8, alignItems: 'center', paddingBottom: 2, borderBottomWidth: 1 },
  heads: { height: 28, alignItems: 'center', borderBottomWidth: 1 },
  lead: { width: LEAD, flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  played: { width: 40 },
  points: { width: 34, textAlign: 'right' },
  cells: { flexDirection: 'row', gap: 4, marginLeft: 8, paddingHorizontal: 2 },
  head: { width: CELL - 4, alignItems: 'center' },
  player: { height: 36, alignItems: 'center', borderBottomWidth: 1 },
  absent: { opacity: 0.6 },
  bottom: { flexDirection: 'row', gap: 40 },
  help: { marginTop: 2, marginBottom: 14 },
  lost: { flex: 2.4, minWidth: 0 },
  lostTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  causes: { flexDirection: 'row', gap: 28 },
  causeTitle: { marginTop: 6, marginBottom: 4 },
  cause: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 34 },
});
