import { StyleSheet, View } from 'react-native';

import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import { formatEfficiency, formatPercent } from '@/lib/format';
import type { MatchReport } from '@/lib/report';
import { OUR_ERRORS, THEIR_PLAY, sumCauses, totalErrors, totalSources } from '@/lib/stats';
import type { Match } from '@/types';

import { SanctionCards } from './sanction-cards';
import { Text } from './ui/text';

/** Always the light palette: the image travels to other people's screens, not ours. */
const C = Colors.light;

/** Wide enough to read on a phone, narrow enough to stay one tidy image. */
export const SHARE_CARD_WIDTH = 360;

/**
 * A finished match on one card, to share as an image: result and sets, the
 * team's key numbers, the top scorers and where each side's points came from.
 */
export function MatchShareCard({
  match,
  report,
  teamName,
}: {
  match: Match;
  report: MatchReport;
  teamName: string;
}) {
  const { t, locale, formatDate } = useTranslation();

  const sources = [
    { key: 'attack', label: t('stats.source.attack'), count: report.sources.attack, color: C.primary },
    { key: 'block', label: t('stats.source.block'), count: report.sources.block, color: '#A78BFA' },
    { key: 'serve', label: t('stats.source.serve'), count: report.sources.serve, color: '#DDD6FE' },
    {
      key: 'opponentErrors',
      label: t('stats.source.opponentErrors'),
      count: report.sources.opponentErrors,
      color: C.borderStrong,
    },
  ];
  const sourceTotal = totalSources(report.sources);
  const theirPlay = sumCauses(report.lost, THEIR_PLAY);
  const ourErrors = sumCauses(report.lost, OUR_ERRORS);
  const theirTotal = theirPlay + ourErrors;
  const top = report.rows.slice(0, 3);
  const topMax = Math.max(...top.map((r) => r.points), 1);
  const resultColor = report.result === 'win' ? C.win : report.result === 'loss' ? C.loss : C.textSecondary;
  const resultSoft = report.result === 'win' ? C.winSoft : report.result === 'loss' ? C.lossSoft : C.surfaceAlt;

  const meta = [formatDate(match.date, 'long'), t(`matches.venue.${match.venue}`), match.competition]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.card}>
      {/* The header band: who played whom, when, and how it ended. */}
      <View style={styles.band}>
        <Text style={[styles.brand, { color: '#DDD6FE' }]}>{t('report.title').toUpperCase()}</Text>
        <Text style={[styles.title, { color: C.onPrimary }]} numberOfLines={2}>
          {teamName} vs {match.opponent}
        </Text>
        <Text style={[styles.meta, { color: '#EDE9FE' }]} numberOfLines={2}>
          {meta}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.resultRow}>
          <View style={[styles.badge, { backgroundColor: resultSoft }]}>
            <Text style={[styles.badgeText, { color: resultColor }]}>{t(`matches.${report.result}`)}</Text>
          </View>
          <Text style={[styles.bigScore, { color: resultColor }]}>
            {report.setsWon}–{report.setsLost}
          </Text>
        </View>

        <View style={styles.sets}>
          {match.sets.map((set, i) => (
            <View key={i} style={[styles.set, { borderColor: C.border }]}>
              <Text style={[styles.setLabel, { color: C.textMuted }]}>{t('matches.set', { n: i + 1 })}</Text>
              <Text style={[styles.setScore, { color: C.text }]}>
                <Text style={{ color: set.us > set.them ? C.win : C.textSecondary }}>{set.us}</Text>
                {' – '}
                <Text style={{ color: set.them > set.us ? C.loss : C.textSecondary }}>{set.them}</Text>
              </Text>
            </View>
          ))}
        </View>

        {report.rows.length > 0 ? (
          <>
            <Text style={[styles.section, { color: C.textMuted }]}>{t('report.keyNumbers').toUpperCase()}</Text>
            <View style={styles.tiles}>
              {(
                [
                  [t('stat.points'), String(report.points)],
                  [t('stat.kills'), String(report.totals.kills)],
                  [t('stat.tips'), String(report.totals.tips)],
                  [t('stat.blockOuts'), String(report.totals.blockOuts)],
                  [t('stat.aces'), String(report.totals.aces)],
                  [t('stat.blocks'), String(report.totals.blocks)],
                  [t('stat.hittingPct'), formatEfficiency(report.hitting)],
                  [t('share.errors'), String(totalErrors(report.totals))],
                ] as const
              ).map(([label, value]) => (
                <View key={label} style={[styles.tile, { backgroundColor: C.surfaceAlt }]}>
                  <Text style={[styles.tileValue, { color: C.text }]}>{value}</Text>
                  <Text style={[styles.tileLabel, { color: C.textMuted }]} numberOfLines={1}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={[styles.section, { color: C.textMuted }]}>{t('report.topScorers').toUpperCase()}</Text>
            {top.map(({ player, points }, i) => (
              <View key={player.id} style={styles.scorer}>
                <View style={[styles.jersey, { backgroundColor: i === 0 ? C.primary : C.surfaceAlt }]}>
                  <Text style={[styles.jerseyText, { color: i === 0 ? C.onPrimary : C.text }]}>
                    {player.number}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <View style={styles.scorerHead}>
                    <Text style={[styles.scorerName, { color: C.text }]} numberOfLines={1}>
                      {player.name}
                    </Text>
                    <Text style={[styles.scorerPoints, { color: C.text }]}>{points}</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: C.surfaceSunken }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${Math.max(4, (points / topMax) * 100)}%`,
                          backgroundColor: i === 0 ? C.primary : C.borderStrong,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))}
          </>
        ) : null}

        {sourceTotal > 0 ? (
          <>
            <Text style={[styles.section, { color: C.textMuted }]}>
              {t('stats.pointSources').toUpperCase()}
            </Text>
            {/* One bar split by source, with its legend: the shape of how we scored. */}
            <View style={styles.stack}>
              {sources
                .filter((s) => s.count > 0)
                .map((s) => (
                  <View key={s.key} style={{ flex: s.count, backgroundColor: s.color }} />
                ))}
            </View>
            <View style={styles.legend}>
              {sources.map((s) => (
                <View key={s.key} style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: s.color }]} />
                  <Text style={[styles.legendText, { color: C.textSecondary }]} numberOfLines={1}>
                    {s.label}{' '}
                    <Text style={{ color: C.text, fontFamily: Fonts.bodySemiBold }}>
                      {s.count} · {formatPercent(s.count / sourceTotal, locale)}
                    </Text>
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {theirTotal > 0 ? (
          <>
            <Text style={[styles.section, { color: C.textMuted }]}>
              {t('share.theirPoints', { count: theirTotal }).toUpperCase()}
            </Text>
            <View style={styles.split}>
              {(
                [
                  [t('live.group.theirPlay'), theirPlay],
                  [t('live.group.ourErrors'), ourErrors],
                ] as const
              ).map(([label, count]) => (
                <View key={label} style={[styles.splitItem, { backgroundColor: C.surfaceAlt }]}>
                  <Text style={[styles.tileValue, { color: C.text }]}>
                    {count}{' '}
                    <Text style={[styles.splitPct, { color: C.textMuted }]}>
                      {formatPercent(count / theirTotal, locale)}
                    </Text>
                  </Text>
                  <Text style={[styles.tileLabel, { color: C.textMuted }]}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {report.sanctions.length > 0 ? (
          <View style={styles.cardsRow}>
            <Text style={[styles.legendText, { color: C.textSecondary }]}>{t('share.cards')}</Text>
            {report.sanctions.map((card, i) => (
              <SanctionCards key={i} kind={card.kind} size={14} />
            ))}
          </View>
        ) : null}

        <Text style={[styles.footer, { color: C.textMuted }]}>{t('report.generated')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    backgroundColor: C.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  band: { backgroundColor: C.primary, padding: Spacing.lg, gap: 2 },
  brand: { fontFamily: Fonts.bodySemiBold, fontSize: 10, letterSpacing: 1.4 },
  title: { fontFamily: Fonts.display, fontSize: 28, lineHeight: 31 },
  meta: { fontFamily: Fonts.body, fontSize: 12 },
  body: { padding: Spacing.lg, gap: Spacing.sm },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  badge: { paddingHorizontal: Spacing.md, paddingVertical: 3, borderRadius: Radius.pill },
  badgeText: { fontFamily: Fonts.bodySemiBold, fontSize: 13 },
  bigScore: { fontFamily: Fonts.display, fontSize: 40, lineHeight: 44 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  set: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.sm, paddingVertical: 4, alignItems: 'center' },
  setLabel: { fontFamily: Fonts.bodyMedium, fontSize: 9, letterSpacing: 0.6 },
  setScore: { fontFamily: Fonts.display, fontSize: 17 },
  section: { fontFamily: Fonts.bodySemiBold, fontSize: 10, letterSpacing: 1, marginTop: Spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  // Four across: eight numbers in two rows.
  tile: { width: (SHARE_CARD_WIDTH - Spacing.lg * 2 - Spacing.xs * 3) / 4, borderRadius: Radius.md, padding: Spacing.sm },
  tileValue: { fontFamily: Fonts.display, fontSize: 22, lineHeight: 25 },
  tileLabel: { fontFamily: Fonts.bodyMedium, fontSize: 10 },
  scorer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  jersey: { width: 30, height: 30, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  jerseyText: { fontFamily: Fonts.display, fontSize: 16 },
  flex: { flex: 1, gap: 3 },
  scorerHead: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  scorerName: { fontFamily: Fonts.bodySemiBold, fontSize: 13, flexShrink: 1 },
  scorerPoints: { fontFamily: Fonts.display, fontSize: 16 },
  track: { height: 5, borderRadius: 3 },
  fill: { height: 5, borderRadius: 3 },
  stack: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  legend: { gap: 3 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontFamily: Fonts.body, fontSize: 12 },
  split: { flexDirection: 'row', gap: Spacing.xs },
  splitItem: { flex: 1, borderRadius: Radius.md, padding: Spacing.sm },
  splitPct: { fontFamily: Fonts.bodyMedium, fontSize: 12 },
  cardsRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.md },
  footer: { fontFamily: Fonts.bodyMedium, fontSize: 10, textAlign: 'center', marginTop: Spacing.md },
});
