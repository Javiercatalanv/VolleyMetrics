import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, Trash2, Users, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { StatEntry } from '@/components/stat-entry';
import { Button, IconButton } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/feedback';
import { Field, SegmentedControl, Stepper, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { IconSize, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { Alert } from '@/lib/alert';
import { todayISO } from '@/lib/format';
import { OUR_ERRORS, THEIR_PLAY } from '@/lib/stats';
import { useTeamStore } from '@/store/useTeamStore';
import {
  emptyStat,
  type LossCause,
  type PlayerMatchStat,
  type SetScore,
  type StatKey,
  type Venue,
} from '@/types';

const MAX_SETS = 5;

const CAUSE_GROUPS: { title: TranslationKey; causes: LossCause[] }[] = [
  { title: 'live.group.theirPlay', causes: THEIR_PLAY },
  { title: 'live.group.ourErrors', causes: OUR_ERRORS },
];

export default function MatchEditScreen() {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { t } = useTranslation();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);
  const matches = useTeamStore((s) => s.matches);
  const addMatch = useTeamStore((s) => s.addMatch);
  const updateMatch = useTeamStore((s) => s.updateMatch);
  const removeMatch = useTeamStore((s) => s.removeMatch);
  const restoreMatch = useTeamStore((s) => s.restoreMatch);

  const existing = matches.find((m) => m.id === id);
  // A match stays in its own category, even if another one is open while editing it.
  const categoryId = existing?.categoryId ?? activeCategoryId;

  // That category's active roster. Anyone who already has a line in this match
  // stays selectable too — inactive, or since moved to another category.
  const lineup = useMemo(
    () =>
      players.filter(
        (p) =>
          (p.active && p.categoryIds.includes(categoryId)) ||
          existing?.stats.some((s) => s.playerId === p.id),
      ),
    [players, existing, categoryId],
  );

  const [opponent, setOpponent] = useState(existing?.opponent ?? '');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [venue, setVenue] = useState<Venue>(existing?.venue ?? 'home');
  const [competition, setCompetition] = useState(existing?.competition ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [opponentErrors, setOpponentErrors] = useState(existing?.opponentErrors ?? 0);
  const [pointsLost, setPointsLost] = useState<Partial<Record<LossCause, number>>>(
    existing?.pointsLost ?? {},
  );
  // Tucked away unless the match already has causes: most matches typed in by hand won't.
  const [showCauses, setShowCauses] = useState(() =>
    Object.values(existing?.pointsLost ?? {}).some((n) => n > 0),
  );
  const [sets, setSets] = useState<SetScore[]>(
    existing?.sets.length ? existing.sets : [{ us: 0, them: 0 }],
  );
  const [statLines, setStatLines] = useState<Record<string, PlayerMatchStat>>(() =>
    Object.fromEntries(
      lineup.map((p) => [
        p.id,
        existing?.stats.find((s) => s.playerId === p.id) ?? emptyStat(p.id),
      ]),
    ),
  );
  const [playedIds, setPlayedIds] = useState<Set<string>>(
    () => new Set(existing?.stats.map((s) => s.playerId) ?? []),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ opponent?: string; sets?: string }>({});

  const setStat = (playerId: string, key: StatKey, value: number) => {
    setStatLines((prev) => ({
      ...prev,
      [playerId]: { ...(prev[playerId] ?? emptyStat(playerId)), [key]: value },
    }));
    // Recording a number means they were on court; no need to flip a toggle too.
    if (value > 0) setPlayedIds((prev) => new Set(prev).add(playerId));
  };

  const togglePlayed = (playerId: string, played: boolean) =>
    setPlayedIds((prev) => {
      const next = new Set(prev);
      if (played) next.add(playerId);
      else next.delete(playerId);
      return next;
    });

  const validate = () => {
    const next: typeof errors = {};

    if (!opponent.trim()) next.opponent = t('matches.errorOpponent');

    const scored = sets.filter((s) => s.us > 0 || s.them > 0);
    if (scored.length === 0) {
      next.sets = t('matches.errorSets');
    } else {
      const tieIndex = scored.findIndex((s) => s.us === s.them);
      if (tieIndex >= 0) next.sets = t('matches.errorSetTie', { n: tieIndex + 1 });
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = () => {
    if (!validate()) return;

    const scoredSets = sets.filter((s) => s.us > 0 || s.them > 0);
    // The per-set stats of a match scored live stay only while its sets still line up with them.
    const sameSets =
      existing?.sets.length === scoredSets.length &&
      existing.sets.every((s, i) => s.us === scoredSets[i].us && s.them === scoredSets[i].them);

    const payload = {
      categoryId,
      opponent: opponent.trim(),
      date,
      venue,
      competition: competition.trim() || undefined,
      notes: notes.trim() || undefined,
      sets: scoredSets,
      setStats: sameSets ? existing?.setStats : undefined,
      stats: [...playedIds].map((playerId) => statLines[playerId] ?? emptyStat(playerId)),
      opponentErrors: opponentErrors > 0 ? opponentErrors : undefined,
      pointsLost: Object.values(pointsLost).some((n) => n > 0)
        ? (Object.fromEntries(
            Object.entries(pointsLost).filter(([, n]) => n > 0),
          ) as Partial<Record<LossCause, number>>)
        : undefined,
    };

    if (existing) updateMatch(existing.id, payload);
    else addMatch(payload);
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('matches.deleteConfirm'), t('matches.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeMatch(existing.id);
          router.dismissTo('/matches');
          toast({
            message: t('matches.deleted'),
            actionLabel: t('common.undo'),
            onAction: () => restoreMatch(existing),
          });
        },
      },
    ]);
  };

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
                    onPress={() => setSets((prev) => [...prev, { us: 0, them: 0 }])}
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
                        onPress={() => setSets((prev) => prev.filter((_, i) => i !== index))}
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
                        onChange={(value) =>
                          setSets((prev) => prev.map((s, i) => (i === index ? { ...s, us: value } : s)))
                        }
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
                        onChange={(value) =>
                          setSets((prev) =>
                            prev.map((s, i) => (i === index ? { ...s, them: value } : s)),
                          )
                        }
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
                          onChange={(value) => setPointsLost((prev) => ({ ...prev, [cause]: value }))}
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
                  stat={statLines[player.id] ?? emptyStat(player.id)}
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
