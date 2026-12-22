import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useMeasureForm } from '@/hooks/forms/use-measure-form';
import { useTranslation } from '@/i18n';
import { PHYSICAL_METRICS } from '@/lib/physical';
import { useTeamStore } from '@/store/useTeamStore';

import { Input, T } from '../ui';
import { DateInput, FormDialog, Labeled, TextArea } from './parts';

export function DesktopMeasureForm() {
  const { t } = useTranslation();
  const form = useMeasureForm();
  const { existing, errors } = form;
  const player = useTeamStore((s) => s.players.find((p) => p.id === (existing?.playerId ?? form.playerId)));
  const notes = `${t('matches.notes')} (${t('common.optional')})`;
  return (
    <FormDialog
      onSave={form.save}
      error={errors.form}
      danger={existing ? { label: t('common.delete'), onPress: form.confirmDelete } : undefined}>
      <Stack.Screen options={{ title: existing ? t('physical.edit') : t('physical.new') }} />
      {player ? (
        <T size={14} weight="semibold">
          {player.number} {player.name}
        </T>
      ) : null}
      <View style={styles.row}>
        {PHYSICAL_METRICS.map((metric, index) => {
          const label = `${t(`physical.metric.${metric.key}`)} (${metric.unit})`;
          return (
            <Labeled grow key={metric.key} label={label} error={errors[metric.key]}>
              <Input
                label={label}
                placeholder="—"
                value={form.inputs[metric.key]}
                onChange={(value) => form.setInput(metric.key, value)}
                invalid={!!errors[metric.key]}
                autoFocus={index === 0}
              />
            </Labeled>
          );
        })}
        <Labeled grow label={t('physical.date')}>
          <DateInput label={t('physical.date')} value={form.date} onChange={form.setDate} />
        </Labeled>
      </View>
      <Labeled label={notes}>
        <TextArea
          label={notes}
          placeholder={t('physical.notesPlaceholder')}
          value={form.notes}
          onChange={form.setNotes}
        />
      </Labeled>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
});
