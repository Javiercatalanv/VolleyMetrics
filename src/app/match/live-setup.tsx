import { useRouter } from 'expo-router';
import { Radio } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { DesktopLiveSetup } from '@/components/desktop/live-setup';
import { Button } from '@/components/ui/button';
import { Field, SegmentedControl, TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useTranslation } from '@/i18n';
import { todayISO } from '@/lib/format';
import { useLiveStore } from '@/store/useLiveStore';
import { useActiveCategory } from '@/store/useTeamStore';
import type { BestOf, Venue } from '@/types';

export default function LiveSetupScreen() {
  return useDesktop() ? <DesktopLiveSetup /> : <PhoneLiveSetup />;
}

function PhoneLiveSetup() {
  const router = useRouter();
  const { t } = useTranslation();
  const start = useLiveStore((s) => s.start);
  const category = useActiveCategory();
  const guardLive = useLiveGuard();

  const [opponent, setOpponent] = useState('');
  const [venue, setVenue] = useState<Venue>('home');
  const [competition, setCompetition] = useState('');
  const [bestOf, setBestOf] = useState<BestOf>(3);
  const [error, setError] = useState<string>();

  const begin = () => {
    if (!opponent.trim()) {
      setError(t('matches.errorOpponent'));
      return;
    }
    if (!category) return;
    // Never silently replace a match that is still being scored.
    guardLive(() => {
      start({
        categoryId: category.id,
        opponent: opponent.trim(),
        date: todayISO(),
        venue,
        competition: competition.trim() || undefined,
        bestOf,
      });
      // replace, so Back from the scoreboard does not land on this form again.
      router.replace('/match/live');
    });
  };

  return (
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
            autoFocus
            error={error}
          />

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

          <Field label={t('live.format')}>
            <SegmentedControl<string>
              accessibilityLabel={t('live.format')}
              value={String(bestOf)}
              onChange={(value) => setBestOf(Number(value) as BestOf)}
              options={[
                { value: '3', label: t('live.bestOf3') },
                { value: '5', label: t('live.bestOf5') },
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

          <Text variant="caption" color="textMuted">
            {t('live.statsNote')}
          </Text>

          <Button
            label={t('live.start')}
            icon={Radio}
            size="lg"
            fullWidth
            onPress={begin}
            style={styles.start}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
  start: { marginTop: Spacing.sm },
});
