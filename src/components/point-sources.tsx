import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { formatPercent } from '@/lib/format';
import type { PointSources as Sources } from '@/lib/stats';

import { BarList } from './charts/bar-list';
import { Card, SectionHeader } from './ui/surfaces';

const ROWS: { key: keyof Sources; label: TranslationKey }[] = [
  { key: 'attack', label: 'stats.source.attack' },
  { key: 'block', label: 'stats.source.block' },
  { key: 'serve', label: 'stats.source.serve' },
  { key: 'opponentErrors', label: 'stats.source.opponentErrors' },
];

/**
 * How the team's points split across attack, block, serve and opponent errors,
 * each with its share. `unrecorded` adds the points no stat accounts for, so a
 * match's rows add up to its score.
 */
export function PointSources({
  sources,
  unrecorded = 0,
  style,
}: {
  sources: Sources;
  unrecorded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { t, locale } = useTranslation();

  const rows = [
    ...ROWS.map(({ key, label }) => ({ id: key, label: t(label), value: sources[key] })),
    ...(unrecorded > 0
      ? [{ id: 'unrecorded', label: t('stats.source.unrecorded'), value: unrecorded }]
      : []),
  ];
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (total === 0) return null;

  return (
    <View style={style}>
      <SectionHeader title={t('stats.pointSources')} />
      <Card tone="flat">
        <BarList
          data={rows.map((row) => ({
            ...row,
            display: t('stats.sourceShare', {
              count: row.value,
              percent: formatPercent(row.value / total, locale),
            }),
          }))}
          emptyLabel=""
        />
      </Card>
    </View>
  );
}
