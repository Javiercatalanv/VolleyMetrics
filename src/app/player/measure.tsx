import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Button, IconButton } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { todayISO } from '@/lib/format';
import {
  METRIC_GROUPS,
  PHYSICAL_METRICS,
  formatMeasurement,
  parseMeasurement,
} from '@/lib/physical';
import { useTeamStore } from '@/store/useTeamStore';
import type { Assessment, PhysicalMetric } from '@/types';

type Inputs = Record<PhysicalMetric, string>;

export default function MeasureScreen() {
  const router = useRouter();
  const toast = useToast();
  const { t, locale } = useTranslation();

  const { playerId, id } = useLocalSearchParams<{ playerId: string; id?: string }>();
  const existing = useTeamStore((s) => s.assessments.find((a) => a.id === id));
  const addAssessment = useTeamStore((s) => s.addAssessment);
  const updateAssessment = useTeamStore((s) => s.updateAssessment);
  const removeAssessment = useTeamStore((s) => s.removeAssessment);
  const restoreAssessment = useTeamStore((s) => s.restoreAssessment);

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [notes, setNotes] = useState(existing?.notes ?? '');
  // Kept as typed text, so "45," mid-entry isn't mangled; parsed on save.
  const [inputs, setInputs] = useState<Inputs>(
    () =>
      Object.fromEntries(
        PHYSICAL_METRICS.map((m) => {
          const value = existing?.values[m.key];
          return [m.key, value === undefined ? '' : formatMeasurement(value, locale)];
        }),
      ) as Inputs,
  );
  const [errors, setErrors] = useState<Partial<Record<PhysicalMetric | 'form', string>>>({});

  const save = () => {
    const next: typeof errors = {};
    const values: Assessment['values'] = {};

    for (const metric of PHYSICAL_METRICS) {
      const text = inputs[metric.key];
      if (!text.trim()) continue;
      const value = parseMeasurement(text);
      if (value === null) next[metric.key] = t('physical.errorNumber');
      else if (value < metric.min || value > metric.max) {
        next[metric.key] = t('physical.errorRange', {
          min: metric.min,
          max: metric.max,
          unit: metric.unit,
        });
      } else values[metric.key] = value;
    }
    if (Object.keys(next).length === 0 && Object.keys(values).length === 0) {
      next.form = t('physical.errorEmpty');
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const payload = { date, values, notes: notes.trim() || undefined };
    if (existing) updateAssessment(existing.id, payload);
    else addAssessment({ ...payload, playerId });
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('physical.deleteConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeAssessment(existing.id);
          router.back();
          toast({
            message: t('physical.deleted'),
            actionLabel: t('common.undo'),
            onAction: () => restoreAssessment(existing),
          });
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? t('physical.edit') : t('physical.new'),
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
            <DateField label={t('physical.date')} required value={date} onChange={setDate} />


            {METRIC_GROUPS.map((group) => (
              <View key={group}>
                <SectionHeader title={t(`physical.group.${group}`)} />
                <View style={styles.row}>
                  {PHYSICAL_METRICS.filter((m) => m.group === group).map((metric) => (
                    <View key={metric.key} style={styles.cell}>
                      <TextField
                        label={`${t(`physical.metric.${metric.key}`)} (${metric.unit})`}
                        value={inputs[metric.key]}
                        onChangeText={(value) => {
                          setInputs((prev) => ({ ...prev, [metric.key]: value }));
                          if (errors[metric.key] || errors.form) {
                            setErrors((prev) => ({ ...prev, [metric.key]: undefined, form: undefined }));
                          }
                        }}
                        keyboardType="decimal-pad"
                        placeholder="—"
                        error={errors[metric.key]}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ))}

            <TextField
              label={`${t('matches.notes')} (${t('common.optional')})`}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('physical.notesPlaceholder')}
              multiline
              numberOfLines={3}
              style={styles.notes}
            />

            {errors.form ? (
              <Text variant="caption" color="dangerTint" accessibilityRole="alert">
                {errors.form}
              </Text>
            ) : null}

            <Button label={t('common.save')} size="lg" fullWidth onPress={save} />
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: Spacing.xl, paddingTop: Spacing.lg },
  // Two measurements side by side: they're short numbers, and pairs read as a set.
  row: { flexDirection: 'row', gap: Spacing.md },
  cell: { flex: 1 },
  notes: { minHeight: 88, textAlignVertical: 'top', paddingTop: Spacing.md },
});
