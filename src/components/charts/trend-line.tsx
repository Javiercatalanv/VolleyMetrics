import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from '../ui/text';

export interface TrendPoint {
  /** Short x-axis tick, e.g. an abbreviated date. */
  label: string;
  value: number;
  /** Longer description used for the accessible summary. */
  description?: string;
}

const HEIGHT = 160;
const PADDING = { top: 16, right: 8, bottom: 26, left: 30 };

/**
 * Team points over the season. Rendered as SVG so it stays crisp at any density
 * and picks up theme tokens, with the value axis labelled and gridlines kept low
 * contrast so they never compete with the data.
 */
export function TrendLine({
  data,
  emptyLabel,
  summaryLabel,
}: {
  data: TrendPoint[];
  emptyLabel: string;
  summaryLabel: string;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);

  if (data.length < 2) {
    return (
      <Text variant="body" color="textMuted" style={styles.empty}>
        {emptyLabel}
      </Text>
    );
  }

  const max = Math.max(...data.map((d) => d.value));
  const min = Math.min(...data.map((d) => d.value), 0);
  const span = max - min || 1;

  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right);
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;

  const x = (i: number) => PADDING.left + (plotWidth * i) / (data.length - 1);
  const y = (value: number) => PADDING.top + plotHeight - ((value - min) / span) * plotHeight;

  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(d.value)}`).join(' ');

  // Show at most 5 x ticks so labels never collide on a narrow screen.
  const tickStep = Math.max(1, Math.ceil(data.length / 5));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summaryLabel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.wrapper}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {[min, min + span / 2, max].map((value) => (
            <Line
              key={value}
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={y(value)}
              y2={y(value)}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}

          {[max, min].map((value) => (
            <SvgText
              key={`axis-${value}`}
              x={PADDING.left - 6}
              y={y(value) + 4}
              fill={colors.textMuted}
              fontSize={FontSize.xs - 1}
              fontFamily={Fonts.body}
              textAnchor="end">
              {Math.round(value)}
            </SvgText>
          ))}

          <Path d={path} stroke={colors.primary} strokeWidth={2.5} fill="none" />

          {data.map((d, i) => (
            <Circle
              key={`${d.label}-${i}`}
              cx={x(i)}
              cy={y(d.value)}
              r={4}
              fill={colors.surface}
              stroke={colors.primary}
              strokeWidth={2.5}
            />
          ))}

          {data.map((d, i) =>
            i % tickStep === 0 || i === data.length - 1 ? (
              <SvgText
                key={`tick-${i}`}
                x={x(i)}
                y={HEIGHT - 8}
                fill={colors.textMuted}
                fontSize={FontSize.xs - 1}
                fontFamily={Fonts.body}
                textAnchor="middle">
                {d.label}
              </SvgText>
            ) : null,
          )}
        </Svg>
      ) : (
        <View style={{ height: HEIGHT }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%' },
  empty: { paddingVertical: Spacing.lg },
});
