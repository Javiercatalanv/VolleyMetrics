import { Stack, useRouter } from 'expo-router';
import { Plus, Trash2, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { StatEntry } from '@/components/stat-entry';
import { DesktopMatchForm } from '@/components/desktop/forms/match';
import { Button, IconButton } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/feedback';
import { Field, SegmentedControl, Stepper, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { MAX_SETS, useMatchForm } from '@/hooks/forms/use-match-form';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { OUR_ERRORS, THEIR_PLAY } from '@/lib/stats';
import type { LossCause, Venue } from '@/types';

const CAUSE_GROUPS: { title: TranslationKey; causes: LossCause[] }[] = [
  { title: 'live.group.theirPlay', causes: THEIR_PLAY },
  { title: 'live.group.ourErrors', causes: OUR_ERRORS },
];

export default function MatchEditScreen() {
  return useDesktop() ? <DesktopMatchForm /> : <PhoneMatchForm />;
}

function PhoneMatchForm() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();

  const {
    existing,
    lineup,
    opponent,
    setOpponent,
    date,
    setDate,
    venue,
    setVenue,
    competition,
    setCompetition,
    notes,
    setNotes,
    sets,
    addSet,
    removeSet,
    setScore,
    opponentErrors,
    setOpponentErrors,
    pointsLost,
    setCause,
    statOf,
    setStat,
    playedIds,
    togglePlayed,
    errors,
    save,
    confirmDelete,
  } = useMatchForm();
  // Tucked away unless the match already has causes: most matches typed in by hand won't.
  const [showCauses, setShowCauses] = useState(() => Object.values(pointsLost).some((n) => n > 0));
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (lineup.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: t('matches.new') }} />
        <Screen edges={{ top: false, bottom: true }}>
          <EmptyState
            icon={Users}
            title={t('matches.noRoster')}
            body={t('matches.noRosterBody')}
            actionLabel={t('team.new')}
            onAction={() => router.replace('/player/edit')}
          />
        </Screen>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? t('matches.edit') : t('matches.new'),
          headerRight: existing
            ? () => (
                <IconButton
                  icon={Trash2}
                  tone="danger"
                  accessibilityLabel={t('common.delete')}
                  onPress={confirmDelete}
                />
              )
            : undefined,
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <Screen edges={{ top: false, bottom: true }}>
          <View style={styles.form}>
            <TextField
              label={t('matches.opponent')}
              required
              value={opponent}
              onChangeText={setOpponent}
              placeholder={t('matches.opponentPlaceholder')}
              autoCapitalize="words"
              error={errors.opponent}
            />

            <DateField label={t('matches.date')} required value={date} onChange={setDate} />

            <Field label={t('matches.venue')}>
              <SegmentedControl<Venue>
                accessibilityLabel={t('matches.venue')}
                value={venue}
                onChange={setVenue}
                options={[
                  { value: 'home', label: t('matches.venue.home') },
                  { value: 'away', label: t('matches.venue.away') },
                  { value: 'neutral', label: t('matches.venue.neutral') },
                ]}
              />
            </Field>

            <TextField
              label={`${t('matches.competition')} (${t('common.optional')})`}
              value={competition}
              onChangeText={setCompetition}
              placeholder={t('matches.competitionPlaceholder')}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t('matches.sets')}
              action={
                sets.length < MAX_SETS ? (
                  <IconButton
                    icon={Plus}
                    tone="primary"
                    accessibilityLabel={t('matches.addSet')}
                    onPress={addSet}
                  />
                ) : undefined
              }
            />
            <View style={styles.sets}>
              {sets.map((set, index) => (
                <Card key={index} tone="flat" style={styles.setCard}>
                  <View style={styles.setHeader}>
                    <Text variant="label" color="textMuted" uppercase>
                      {t('matches.set', { n: index + 1 })}
                    </Text>
                    {sets.length > 1 ? (
                      <IconButton
                        icon={X}
                        accessibilityLabel={t('matches.removeSet', { n: index + 1 })}
                        size={IconSize.md}
                        onPress={() => removeSet(index)}
                      />
                    ) : null}
                  </View>
                  <View style={styles.setScores}>
                    <View style={styles.setScore}>
                      <Text variant="caption" color="textSecondary">
                        {t('matches.us')}
                      </Text>
                      <Stepper
                        label={`${t('matches.set', { n: index + 1 })} — ${t('matches.us')}`}
                        value={set.us}
                        max={99}
                        onChange={(value) => setScore(index, 'us', value)}
                      />
                    </View>
                    <View style={styles.setScore}>
                      <Text variant="caption" color="textSecondary">
                        {t('matches.them')}
                      </Text>
                      <Stepper
                        label={`${t('matches.set', { n: index + 1 })} — ${t('matches.them')}`}
                        value={set.them}
                        max={99}
                        onChange={(value) => setScore(index, 'them', value)}
                      />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
            {errors.sets ? (
              <Text variant="caption" accessibilityRole="alert" style={{ color: colors.dangerTint, marginTop: Spacing.sm }}>
                {errors.sets}
              </Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Field label={t('stat.opponentErrors')}>
              <Stepper
                label={t('stat.opponentErrors')}
                value={opponentErrors}
                max={999}
                onChange={setOpponentErrors}
              />
            </Field>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t('matches.pointsLost')}
              action={
                <Button
                  label={showCauses ? t('matches.hide') : t('matches.show')}
                  variant="ghost"
                  onPress={() => setShowCauses((shown) => !shown)}
                />
              }
            />
            {showCauses ? (
              <Card tone="flat" style={styles.causes}>
                {CAUSE_GROUPS.map(({ title, causes }) => (
                  <View key={title} style={styles.causeGroup}>
                    <Text variant="label" color="textMuted" uppercase>
                      {t(title)}
                    </Text>
                    {causes.map((cause) => (
                      <View key={cause} style={styles.causeRow}>
                        <Text variant="label" color="textSecondary" numberOfLines={2} style={styles.flex}>
                          {t(`cause.${cause}`)}
                        </Text>
                        <Stepper
                          label={t(`cause.${cause}`)}
                          value={pointsLost[cause] ?? 0}
                          max={99}
                          onChange={(value) => setCause(cause, value)}
                        />
                      </View>
                    ))}
                  </View>
                ))}
              </Card>
            ) : null}
          </View>

          <View style={styles.section}>
            <SectionHeader title={t('matches.playerStats')} hint={t('matches.selectPlayers')} />
            <View style={styles.players}>
              {lineup.map((player) => (
                <StatEntry
                  key={player.id}
                  player={player}
                  stat={statOf(player.id)}
                  played={playedIds.has(player.id)}
                  expanded={expandedId === player.id}
                  onToggleExpanded={() =>
                    setExpandedId((prev) => (prev === player.id ? null : player.id))
                  }
                  onTogglePlayed={(played) => togglePlayed(player.id, played)}
                  onChange={(key, value) => setStat(player.id, key, value)}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <TextField
              label={`${t('matches.notes')} (${t('common.optional')})`}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('matches.notesPlaceholder')}
              multiline
              numberOfLines={3}
              style={styles.notes}
            />
          </View>

          <Button label={t('common.save')} size="lg" fullWidth onPress={save} style={styles.save} />
        </Screen>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
  section: { marginTop: Spacing.xxl },
  sets: { gap: Spacing.sm },
  setCard: { padding: Spacing.md, gap: Spacing.sm },
  setHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setScores: { flexDirection: 'row', gap: Spacing.md },
  setScore: { flex: 1, gap: Spacing.xs },
  players: { gap: Spacing.sm },
  causes: { gap: Spacing.lg },
  causeGroup: { gap: Spacing.sm },
  causeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  notes: { minHeight: 88, textAlignVertical: 'top', paddingTop: Spacing.md },
  save: { marginTop: Spacing.xxl },
});
