import { ExternalLink, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useColors } from '@/hooks/use-theme';
import { useVideoLibrary } from '@/hooks/use-video-library';
import { useTranslation } from '@/i18n';
import { formatEfficiency, formatSets, shortDate } from '@/lib/format';
import { hittingPct, matchResult, points, setsLost, setsWon, totalErrors } from '@/lib/stats';
import { youTubeThumbnailUrl } from '@/lib/youtube';
import { useTeamStore } from '@/store/useTeamStore';
import type { Match, Video } from '@/types';

import { Cell, DataTable, type Column } from './data-table';
import { DButton, EmptyPane, Input, PageBar, PlayerName, Select, T, TextLink, Title, useOpen, useSideBySide } from './ui';

const NO_MATCH = '';

/** The squad's footage on the left; the picked video, with the match it shows, on the right. */
export function DesktopVideos() {
  const colors = useColors();
  const sideBySide = useSideBySide();
  const { t, locale } = useTranslation();
  const go = useOpen();
  const { videos, matches, link, setLink, error, add, open, remove, matchOf, linkTo } = useVideoLibrary();

  const [pickedId, setPickedId] = useState<string>();
  const picked = videos.find((v) => v.id === pickedId) ?? videos[0];
  const titleOf = (video: Video) => video.title ?? t('videos.untitled');

  const save = () => {
    const video = add();
    if (video) setPickedId(video.id);
  };

  const columns: Column<Video>[] = [
    {
      key: 'title',
      label: t('videos.title'),
      flex: 4,
      render: (v) => (
        <View style={styles.video}>
          <Thumbnail video={v} style={styles.thumb} />
          <T size={14} weight="semibold" numberOfLines={2} style={styles.flex}>
            {titleOf(v)}
          </T>
        </View>
      ),
      sortValue: titleOf,
    },
    {
      key: 'match',
      label: t('desktop.linkedMatch'),
      flex: 2,
      render: (v) => {
        const match = matchOf(v);
        return <Cell secondary>{match ? `${match.opponent}, ${shortDate(match.date, locale)}` : '—'}</Cell>;
      },
      sortValue: (v) => matchOf(v)?.date ?? '',
    },
    {
      key: 'added',
      label: t('desktop.added'),
      width: 96,
      align: 'right',
      render: (v) => <Cell>{shortDate(v.createdAt, locale)}</Cell>,
      sortValue: (v) => v.createdAt,
    },
  ];

  const list = (
    <View style={styles.list}>
      <View>
        <View style={styles.form}>
          <T weight="semibold">{t('videos.linkLabel')}</T>
          <View style={styles.flex}>
            <Input
              label={t('videos.linkLabel')}
              placeholder={t('videos.placeholder')}
              value={link}
              onChange={setLink}
              invalid={!!error}
              onEnter={save}
            />
          </View>
          <DButton label={t('videos.add')} icon={Plus} variant="primary" disabled={!link.trim()} onPress={save} />
        </View>
        {error ? (
          <T size={12} color="dangerTint" accessibilityRole="alert" style={styles.error}>
            {error}
          </T>
        ) : null}
      </View>
      {videos.length === 0 ? (
        <EmptyPane title={t('videos.empty')} body={t('desktop.videosEmpty')} />
      ) : (
        <DataTable
          columns={columns}
          rows={videos}
          rowHeight={80}
          minWidth={520}
          keyOf={(v) => v.id}
          rowLabel={titleOf}
          selectedKey={picked?.id}
          onRowPress={(v) => setPickedId(v.id)}
        />
      )}
    </View>
  );

  const match = picked ? matchOf(picked) : undefined;
  const detail = picked ? (
    <View style={styles.detail}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${titleOf(picked)}. ${t('videos.open')}`}
        onPress={() => open(picked)}
        style={({ hovered }) => hovered && styles.hovered}>
        <Thumbnail video={picked} style={styles.poster} />
      </Pressable>
      <View>
        <Title size={24}>{titleOf(picked)}</Title>
        <T color="textSecondary">
          {[picked.author, t('desktop.addedOn', { date: shortDate(picked.createdAt, locale) })].filter(Boolean).join(' · ')}
        </T>
      </View>
      <View style={styles.actions}>
        <DButton label={t('videos.open')} icon={ExternalLink} variant="primary" onPress={() => open(picked)} />
        <View style={styles.flex} />
        <DButton label={t('common.delete')} danger onPress={() => remove(picked)} />
      </View>
      <View style={[styles.match, { borderColor: colors.border }]}>
        <View style={styles.matchTitle}>
          <Title>{t('desktop.theMatch')}</Title>
          <Select
            label={t('videos.linkMatch')}
            width={230}
            value={match?.id ?? NO_MATCH}
            onChange={(id) => linkTo(picked, id || undefined)}
            options={[
              { value: NO_MATCH, label: t('desktop.noLinkedMatch') },
              ...matches.map((m) => ({ value: m.id, label: `${shortDate(m.date, locale)} · ${m.opponent}` })),
            ]}
          />
        </View>
        {match ? <LinkedMatch match={match} onOpen={() => go.match(match.id)} /> : null}
      </View>
    </View>
  ) : null;

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <PageBar title={t('videos.title')} />
      {sideBySide ? (
        <View style={styles.panes}>
          <ScrollView style={styles.flex}>{list}</ScrollView>
          {detail ? (
            <ScrollView style={[styles.aside, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {detail}
            </ScrollView>
          ) : null}
        </View>
      ) : (
        <ScrollView>
          {list}
          {detail ? <View style={{ backgroundColor: colors.surface }}>{detail}</View> : null}
        </ScrollView>
      )}
    </View>
  );
}

function LinkedMatch({ match, onOpen }: { match: Match; onOpen: () => void }) {
  const { t, locale } = useTranslation();
  const players = useTeamStore((s) => s.players);
  const top = useMemo(
    () =>
      match.stats
        .flatMap((stat) => {
          const player = players.find((p) => p.id === stat.playerId);
          return player && points(stat) > 0 ? [{ player, stat }] : [];
        })
        .sort((a, b) => points(b.stat) - points(a.stat))
        .slice(0, 3),
    [match, players],
  );
  const result = matchResult(match);
  type Row = (typeof top)[number];
  const columns: Column<Row>[] = [
    {
      key: 'player',
      label: t('report.topScorers'),
      flex: 3,
      render: ({ player }) => <PlayerName number={player.number} name={player.name} />,
    },
    { key: 'points', label: t('stat.points'), align: 'right', render: ({ stat }) => <Cell>{points(stat)}</Cell> },
    {
      key: 'hitting',
      label: t('report.col.hitting'),
      align: 'right',
      render: ({ stat }) => <Cell>{formatEfficiency(hittingPct(stat))}</Cell>,
    },
    { key: 'errors', label: t('report.col.errors'), align: 'right', render: ({ stat }) => <Cell>{totalErrors(stat)}</Cell> },
  ];
  return (
    <>
      <View style={styles.result}>
        <T size={44} weight="display" color={result === 'draw' ? 'text' : result}>
          {setsWon(match)}–{setsLost(match)}
        </T>
        <View style={styles.flex}>
          <T size={14} weight="semibold" numberOfLines={1}>
            {t('common.vs')} {match.opponent}
          </T>
          <T color="textSecondary" numberOfLines={2}>
            {shortDate(match.date, locale)} · {formatSets(match.sets)}
          </T>
        </View>
      </View>
      {top.length > 0 ? (
        <DataTable
          columns={columns}
          rows={top}
          keyOf={({ player }) => player.id}
          rowLabel={({ player, stat }) => `${player.number} ${player.name}, ${t('stat.points')}: ${points(stat)}`}
        />
      ) : null}
      <TextLink label={t('desktop.openMatch')} onPress={onOpen} />
    </>
  );
}

/** YouTube's still is 4:3 with black bars top and bottom; drawn a third taller, they fall outside. */
function Thumbnail({ video, style }: { video: Video; style: object }) {
  const colors = useColors();
  return (
    <View style={[styles.still, style, { backgroundColor: colors.surfaceSunken }]}>
      <Image
        source={{ uri: youTubeThumbnailUrl(video.youtubeId) }}
        resizeMode="cover"
        style={styles.image}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { flex: 1 },
  panes: { flex: 1, flexDirection: 'row' },
  list: { paddingTop: 14, paddingBottom: 24, paddingHorizontal: 24, gap: 10 },
  form: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { marginTop: 4 },
  video: { flexDirection: 'row', alignItems: 'center', gap: 14, alignSelf: 'stretch' },
  still: { overflow: 'hidden', borderRadius: 4 },
  image: { position: 'absolute', left: 0, right: 0, top: '-16.667%', height: '133.333%' },
  thumb: { width: 112, height: 63 },
  poster: { width: '100%', aspectRatio: 16 / 9, borderRadius: 6 },
  aside: { flexGrow: 0, width: 480, borderLeftWidth: 1 },
  detail: { paddingTop: 16, paddingBottom: 24, paddingHorizontal: 24, gap: 16 },
  hovered: { opacity: 0.88 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  match: { gap: 10, paddingTop: 14, borderTopWidth: 1 },
  matchTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
