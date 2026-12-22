import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { Alert } from '@/lib/alert';
import { todayISO } from '@/lib/format';
import { PHYSICAL_METRICS, formatMeasurement, parseMeasurement } from '@/lib/physical';
import { useTeamStore } from '@/store/useTeamStore';
import type { Assessment, PhysicalMetric } from '@/types';

type Inputs = Record<PhysicalMetric, string>;

/** A physical test being added or corrected, for the phone's form and the desktop's dialog. */
export function useMeasureForm() {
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

  const setInput = (key: PhysicalMetric, value: string) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
    if (errors[key] || errors.form) setErrors((prev) => ({ ...prev, [key]: undefined, form: undefined }));
  };

  return { existing, playerId, date, setDate, notes, setNotes, inputs, setInput, errors, save, confirmDelete };
}
