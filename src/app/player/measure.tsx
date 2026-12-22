import { Stack } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { DesktopMeasureForm } from '@/components/desktop/forms/measure';
import { Button, IconButton } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { TextField } from '@/components/ui/fields';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { useDesktop } from '@/constants/layout';
import { Spacing } from '@/constants/theme';
import { useMeasureForm } from '@/hooks/forms/use-measure-form';
import { useTranslation } from '@/i18n';
import {
  METRIC_GROUPS,
  PHYSICAL_METRICS,
} from '@/lib/physical';

export default function MeasureScreen() {
  return useDesktop() ? <DesktopMeasureForm /> : <PhoneMeasureForm />;
}

function PhoneMeasureForm() {
  const { t } = useTranslation();

  const { existing, date, setDate, notes, setNotes, inputs, setInput, errors, save, confirmDelete } =
    useMeasureForm();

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
                        onChangeText={(value) => setInput(metric.key, value)}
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
