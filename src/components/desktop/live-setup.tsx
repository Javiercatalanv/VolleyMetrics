import { useRouter } from 'expo-router';
import { Radio } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLineup } from '@/hooks/forms/use-lineup';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { todayISO } from '@/lib/format';
import { emptyLineup, hasAnyone, rotationBaseFor, type Side } from '@/lib/rotation';
import { loadRallyLog } from '@/store/rally-logs';
import { useLiveStore } from '@/store/useLiveStore';
import { useActiveCategory, useCategoryMatches, useCategoryPlayers } from '@/store/useTeamStore';
import type { BestOf, Venue } from '@/types';

import { Dialog } from './dialog';
import { LineupEditor } from './forms/lineup';
import { DateInput, FormDialog, Labeled } from './forms/parts';
import { DButton, Input, Segmented, T, Title } from './ui';

/**
 * Everything a live match needs before its first point, in one dialog: the match
 * on the left, where our six start on the right — already as they started last time.
 */
export function DesktopLiveSetup() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const guardLive = useLiveGuard();
  const start = useLiveStore((s) => s.start);
  const setRotation = useLiveStore((s) => s.setRotation);
  const category = useActiveCategory();
  const matches = useCategoryMatches();
  const players = useCategoryPlayers();
  const roster = useMemo(() => players.filter((p) => p.active), [players]);

  const [opponent, setOpponent] = useState('');
  const [date, setDate] = useState(todayISO);
  const [venue, setVenue] = useState<Venue>('home');
  const [competition, setCompetition] = useState(() => matches[0]?.competition ?? '');
  const [bestOf, setBestOf] = useState<BestOf>(3);
  /** The form is ready: only who serves first is left to say. */
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const lineup = useLineup({
    categoryId: category?.id,
    roster,
    playerById,
    initial: () => ({ us: emptyLineup<string>() }),
  });
  const [fromLast, setFromLast] = useState(false);

  // The newest match scored with positions says how this squad lines up. Only once,
  // and only while nobody has been placed by hand.
  useEffect(() => {
    let stale = false;
    const load = async () => {
      for (const match of matches.slice(0, 5)) {
        const log = await loadRallyLog(match.id).catch(() => null);
        const base = log && rotationBaseFor(log, 0);
        if (stale) return;
        if (!base || base.afterPointId !== null || !hasAnyone(base.us)) continue;
        const here = (id: string | null | undefined) => (id && roster.some((p) => p.id === id) ? id : null);
        const last = base.us.map(here);
        if (!hasAnyone(last)) return;
        lineup.setUs((current) => (hasAnyone(current) ? current : last));
        lineup.setLibero(here(base.libero));
        lineup.setLiberoFor(base.liberoFor);
        setFromLast(true);
        return;
      }
    };
    void load();
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = () => {
    if (!opponent.trim()) return setError(t('matches.errorOpponent'));
    if (lineup.unfinished) return setError(t('rotation.errorUnfinished'));
    if (lineup.liberoIdle) return setError(t('rotation.errorLiberoFor'));
    if (!category) return;
    // Never silently replace a match that is still being scored.
    guardLive(() => setAsking(true));
  };

  const startWith = (serving: Side) => {
    if (!category) return;
    start({
      categoryId: category.id,
      opponent: opponent.trim(),
      date,
      venue,
      competition: competition.trim() || undefined,
      bestOf,
    });
    // Even with nobody placed: who serves is what lets receptions be graded.
    setRotation({
      serving,
      us: lineup.us,
      them: emptyLineup(),
      ...(hasAnyone(lineup.us) ? { libero: lineup.libero ?? undefined, liberoFor: lineup.liberoFor } : {}),
    });
    // replace, so Back from the scoreboard does not land on this form again.
    router.replace('/match/live');
  };

  const names = (values: (string | undefined)[]) => [...new Set(values.filter((v): v is string => !!v))].sort();

  return (
    <FormDialog
      onSave={begin}
      saveLabel={t('live.start')}
      saveIcon={Radio}
      error={error}
      note={t('desktop.live.positionsOptional')}
      bodyStyle={styles.columns}>
        <View style={[styles.match, { borderColor: colors.border }]}>
          <Labeled label={t('matches.opponent')}>
            <Input
              label={t('matches.opponent')}
              placeholder={t('matches.opponentPlaceholder')}
              value={opponent}
              onChange={(value) => {
                setOpponent(value);
                setError(undefined);
              }}
              suggestions={names(matches.map((m) => m.opponent))}
              invalid={!!error && !opponent.trim()}
              autoFocus
            />
          </Labeled>
          <View style={styles.pair}>
            <Labeled grow label={t('matches.date')}>
              <DateInput label={t('matches.date')} value={date} onChange={setDate} />
            </Labeled>
            <Labeled grow label={t('matches.competition')}>
              <Input
                label={t('matches.competition')}
                placeholder={t('common.optional')}
                value={competition}
                onChange={setCompetition}
                suggestions={names(matches.map((m) => m.competition))}
              />
            </Labeled>
          </View>
          <Labeled label={t('matches.venue')}>
            <Segmented<Venue>
              stretch
              label={t('matches.venue')}
              value={venue}
              onChange={setVenue}
              options={(['home', 'away', 'neutral'] as const).map((v) => ({ value: v, label: t(`matches.venue.${v}`) }))}
            />
          </Labeled>
          <Labeled label={t('live.format')}>
            <Segmented
              stretch
              label={t('live.format')}
              value={String(bestOf)}
              onChange={(value) => setBestOf(Number(value) as BestOf)}
              options={[
                { value: '3', label: t('live.bestOf3') },
                { value: '5', label: t('live.bestOf5') },
              ]}
            />
          </Labeled>
        </View>

        <View style={styles.lineup}>
          <View style={styles.titleRow}>
            <Title>{t('desktop.live.positions')}</Title>
            <DButton
              label={t('desktop.live.clear')}
              small
              disabled={!hasAnyone(lineup.us)}
              onPress={() => {
                lineup.setUs(emptyLineup());
                setFromLast(false);
              }}
            />
          </View>
          {fromLast ? (
            <T size={12} color="textMuted">
              {t('desktop.live.samePositions')}
            </T>
          ) : null}
          <LineupEditor
            lineup={lineup}
            roster={roster}
            playerById={playerById}
            // Not known until the match starts.
            serving={false}
            onChange={() => setError(undefined)}
          />
        </View>
        {asking ? (
          <Dialog title={t('rotation.whoServes')} width={440} onClose={() => setAsking(false)}>
            <View style={[styles.servers, { backgroundColor: colors.surface }]}>
              <DButton label={t('matches.us')} variant="primary" onPress={() => startWith('us')} style={styles.server} />
              <DButton label={opponent.trim()} onPress={() => startWith('them')} style={styles.server} />
            </View>
          </Dialog>
        ) : null}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: 24 },
  match: { width: 336, flexShrink: 1, gap: 16, paddingRight: 24, borderRightWidth: 1 },
  lineup: { flex: 1, minWidth: 0, gap: 10 },
  pair: { flexDirection: 'row', gap: 12 },
  servers: { flexDirection: 'row', gap: 12, padding: 24 },
  server: { flex: 1, minWidth: 0, height: 56 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
