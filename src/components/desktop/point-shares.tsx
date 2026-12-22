import { StyleSheet, View } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import {
  OUR_ERRORS,
  THEIR_PLAY,
  lostPoints,
  pointSources,
  sumCauses,
  totalSources,
  unrecordedLost,
  unrecordedPoints,
} from '@/lib/stats';
import type { Match } from '@/types';

import { Meter, SplitBar, T, Title } from './ui';

const scored = (matches: Match[], side: 'us' | 'them') =>
  matches.reduce((sum, m) => sum + m.sets.reduce((s, set) => s + set[side], 0), 0);

/** "Nuestros 743 puntos": whose points, and how many the sets add up to. */
export function PointsTitle({ matches, side }: { matches: Match[]; side: 'us' | 'them' }) {
  const { t } = useTranslation();
  const count = scored(matches, side);
  return (
    <Title style={styles.title}>
      {side === 'us'
        ? t(count === 1 ? 'desktop.ourPoint' : 'desktop.ourPoints', { count })
        : t(count === 1 ? 'desktop.theirPoint' : 'desktop.theirPoints', { count })}
    </Title>
  );
}

/** Where our points came from. Nothing until at least one is recorded. */
export function OurPoints({ matches, height }: { matches: Match[]; height?: number }) {
  const colors = useColors();
  const { t } = useTranslation();
  const sources = pointSources(matches);
  if (totalSources(sources) === 0) return null;
  return (
    <View>
      <PointsTitle matches={matches} side="us" />
      <SplitBar
        height={height}
        shares={[
          { label: t('desktop.src.attack'), value: sources.attack, fill: colors.primary, on: colors.onPrimary },
          { label: t('desktop.src.block'), value: sources.block, fill: colors.chart2, on: colors.onChart },
          { label: t('desktop.src.serve'), value: sources.serve, fill: colors.chart3, on: colors.onChart },
          { label: t('desktop.src.opponentErrors'), value: sources.opponentErrors, fill: colors.chartRest, on: colors.text },
          {
            label: t('stats.source.unrecorded'),
            value: matches.reduce((sum, m) => sum + unrecordedPoints(m), 0),
            fill: colors.surfaceSunken,
            on: colors.text,
          },
        ]}
      />
    </View>
  );
}

/** Whether they earned their points or we gave them away. */
export function TheirPoints({ matches, height }: { matches: Match[]; height?: number }) {
  const colors = useColors();
  const { t } = useTranslation();
  const lost = lostPoints(matches);
  if (sumCauses(lost) === 0) return null;
  return (
    <View>
      <PointsTitle matches={matches} side="them" />
      <SplitBar
        height={height}
        shares={[
          { label: t('live.group.theirPlay'), value: sumCauses(lost, THEIR_PLAY), fill: colors.chartNeutral, on: colors.onChartNeutral },
          { label: t('live.group.ourErrors'), value: sumCauses(lost, OUR_ERRORS), fill: colors.chartRest, on: colors.text },
          {
            label: t('stats.source.unrecorded'),
            value: matches.reduce((sum, m) => sum + unrecordedLost(m), 0),
            fill: colors.surfaceSunken,
            on: colors.text,
          },
        ]}
      />
    </View>
  );
}

/** How they won their points, cause by cause, on the scale of `max`. */
export function LostCauses({ matches, max }: { matches: Match[]; max?: number }) {
  const colors = useColors();
  const { t } = useTranslation();
  const lost = lostPoints(matches);
  const scale = max ?? Math.max(1, ...Object.values(lost));
  return (
    <>
      {(
        [
          ['live.group.theirPlay', THEIR_PLAY, colors.chartNeutral],
          ['live.group.ourErrors', OUR_ERRORS, colors.textMuted],
        ] as const
      ).map(([title, causes, color]) => {
        const listed = causes.filter((c) => lost[c] > 0).sort((a, b) => lost[b] - lost[a]);
        return listed.length === 0 ? null : (
          <View key={title} style={styles.causes}>
            <T size={12} weight="semibold" color="textMuted">
              {t(title)}, {sumCauses(lost, causes)}
            </T>
            {listed.map((cause) => (
              <Meter
                key={cause}
                label={t(`cause.${cause}`)}
                labelWidth={148}
                display={String(lost[cause])}
                value={lost[cause]}
                max={scale}
                color={color}
              />
            ))}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 6 },
  causes: { marginTop: 4 },
});
