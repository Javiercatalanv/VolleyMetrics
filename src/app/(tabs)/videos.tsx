import {
  ExternalLink,
  Link2,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
  Video as VideoIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DesktopVideos } from '@/components/desktop/videos';
import { MatchPicker } from '@/components/match-picker';
import { ScreenHeader } from '@/components/screen-header';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Card } from '@/components/ui/surfaces';
import { Text } from '@/components/ui/text';
import { MaxContentWidth, useDesktop, useDockInset, useSidePadding } from '@/constants/layout';
import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useVideoLibrary } from '@/hooks/use-video-library';
import { useTranslation } from '@/i18n';
import { youTubeThumbnailUrl } from '@/lib/youtube';
import type { Video } from '@/types';

const GAP = Spacing.md;

export default function VideosScreen() {
  return useDesktop() ? <DesktopVideos /> : <PhoneVideos />;
}

function PhoneVideos() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const side = useSidePadding();
  const dockInset = useDockInset();
  const { t, formatDate } = useTranslation();
  const { width } = useWindowDimensions();

  const { category, videos, matches, link, setLink, error, add, open, remove, matchOf, linkTo } = useVideoLibrary();
  const [selected, setSelected] = useState<Video | null>(null);
  // The video whose match is being picked.
  const [linking, setLinking] = useState<Video | null>(null);

  const matchLabel = (video: Video) => {
    const match = matchOf(video);
    return match ? `${t('common.vs')} ${match.opponent} · ${formatDate(match.date)}` : undefined;
  };

  // Two squares across on a phone, three once there is room for them.
  const contentWidth = Math.min(width, MaxContentWidth) - side * 2;
  const columns = width >= 600 ? 3 : 2;
  const tileSize = Math.floor((contentWidth - GAP * (columns - 1)) / columns);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        // Column count is fixed per FlatList instance, so a change remounts it.
        key={columns}
        data={videos}
        numColumns={columns}
        keyExtractor={(video) => video.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.sm,
            paddingBottom: dockInset,
            paddingHorizontal: side,
          },
        ]}
        columnWrapperStyle={{ gap: GAP }}
        ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
        ListHeaderComponent={
          <>
            <ScreenHeader
              title={t('videos.title')}
              subtitle={[
                category?.name,
                videos.length > 0 ? t('videos.count', { count: videos.length }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
            <Card tone="flat" style={styles.addCard}>
              <TextField
                label={t('videos.linkLabel')}
                value={link}
                onChangeText={setLink}
                placeholder={t('videos.placeholder')}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="done"
                onSubmitEditing={add}
                error={error}
              />
              <Button
                label={t('videos.add')}
                icon={Plus}
                fullWidth
                disabled={!link.trim()}
                onPress={add}
              />
            </Card>
          </>
        }
        ListEmptyComponent={
          <EmptyState icon={VideoIcon} title={t('videos.empty')} body={t('videos.emptyBody')} />
        }
        renderItem={({ item }) => (
          <VideoTile
            video={item}
            size={tileSize}
            matchLabel={matchLabel(item)}
            onPress={() => open(item)}
            onOptions={() => setSelected(item)}
            onDelete={() => remove(item)}
          />
        )}
        showsVerticalScrollIndicator={false}
      />

      <ActionSheet
        visible={selected !== null}
        title={selected?.title ?? t('videos.options')}
        onClose={() => setSelected(null)}
        options={
          selected
            ? [
                {
                  key: 'open',
                  label: t('videos.open'),
                  icon: ExternalLink,
                  onPress: () => open(selected),
                },
                {
                  key: 'link',
                  label: matchOf(selected) ? t('videos.changeMatch') : t('videos.linkMatch'),
                  help: matchLabel(selected),
                  icon: Link2,
                  onPress: () => setLinking(selected),
                },
                {
                  key: 'delete',
                  label: t('common.delete'),
                  icon: Trash2,
                  onPress: () => remove(selected),
                },
              ]
            : []
        }
      />

      <MatchPicker
        visible={linking !== null}
        title={t('videos.linkMatch')}
        matches={matches}
        selectedId={linking ? matchOf(linking)?.id : undefined}
        onClose={() => setLinking(null)}
        onPick={(matchId) => {
          if (linking) linkTo(linking, matchId);
        }}
      />
    </View>
  );
}

function VideoTile({
  video,
  size,
  matchLabel,
  onPress,
  onOptions,
  onDelete,
}: {
  video: Video;
  size: number;
  /** "vs Rival · 12 Sep 2026" when the footage is linked to a match. */
  matchLabel?: string;
  onPress: () => void;
  onOptions: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const title = video.title ?? t('videos.untitled');

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}${matchLabel ? `, ${matchLabel}` : ''}. ${t('videos.open')}`}
      accessibilityHint={t('videos.options')}
      accessibilityActions={[{ name: 'delete', label: t('common.delete') }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'delete') onDelete();
      }}
      onPress={onPress}
      onLongPress={onOptions}
      style={({ pressed }) => [
        styles.tile,
        { width: size, height: size, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        pressed && styles.pressed,
      ]}>
      {/* The thumbnail is 4:3 with black bars top and bottom; scaling it to 4/3 of
          the tile height and centring it crops the bars away. */}
      <Image
        source={{ uri: youTubeThumbnailUrl(video.youtubeId) }}
        resizeMode="cover"
        style={styles.thumbnail}
        accessibilityIgnoresInvertColors
      />

      <View style={styles.playBadge}>
        <Play size={IconSize.md} color="#FFFFFF" fill="#FFFFFF" strokeWidth={0} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('videos.options')}: ${title}`}
        hitSlop={8}
        onPress={onOptions}
        style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
        <MoreHorizontal size={IconSize.md} color="#FFFFFF" strokeWidth={2.5} />
      </Pressable>

      {/* Photo scrims are fixed dark, not themed: they sit on the image, not the page. */}
      <View style={styles.caption}>
        {matchLabel ? (
          <Text variant="caption" numberOfLines={1} style={styles.captionMatch}>
            {matchLabel}
          </Text>
        ) : null}
        <Text variant="caption" numberOfLines={2} style={styles.captionText}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  addCard: { gap: Spacing.md, marginBottom: Spacing.xl },
  tile: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  thumbnail: { position: 'absolute', left: 0, right: 0, top: '-16.667%', height: '133.333%' },
  playBadge: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 40,
    height: 40,
    marginTop: -28,
    marginLeft: -20,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  more: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
    width: TouchTarget - 12,
    height: TouchTarget - 12,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  captionText: { color: '#FFFFFF', lineHeight: 16 },
  // Brighter than the title it sits over, so the match is what reads first.
  captionMatch: { color: '#C4B5FD', lineHeight: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
