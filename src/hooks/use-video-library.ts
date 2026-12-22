import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/i18n';
import { fetchYouTubeDetails, parseYouTubeId, youTubeWatchUrl } from '@/lib/youtube';
import { useActiveCategory, useCategoryMatches, useCategoryVideos, useTeamStore } from '@/store/useTeamStore';
import type { Video } from '@/types';

/** The squad's saved videos and everything done to them, for the phone's grid and the desktop's list. */
export function useVideoLibrary() {
  const toast = useToast();
  const { t } = useTranslation();

  const category = useActiveCategory();
  const videos = useCategoryVideos();
  const matches = useCategoryMatches();
  const addVideo = useTeamStore((s) => s.addVideo);
  const updateVideo = useTeamStore((s) => s.updateVideo);
  const removeVideo = useTeamStore((s) => s.removeVideo);
  const restoreVideo = useTeamStore((s) => s.restoreVideo);

  const [link, setLinkText] = useState('');
  const [error, setError] = useState<string>();

  const matchById = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);
  // A link to a match that no longer exists reads as no link at all.
  const matchOf = (video: Video) => (video.matchId ? matchById.get(video.matchId) : undefined);

  const loadDetails = async (video: Pick<Video, 'id' | 'youtubeId'>) => {
    const details = await fetchYouTubeDetails(video.youtubeId);
    if (details?.title) updateVideo(video.id, details);
  };

  // Videos added offline have no title yet; try again once per app session.
  const retried = useRef(new Set<string>());
  useEffect(() => {
    for (const video of videos) {
      if (video.title || retried.current.has(video.id)) continue;
      retried.current.add(video.id);
      loadDetails(video);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos]);

  const setLink = (value: string) => {
    setLinkText(value);
    if (error) setError(undefined);
  };

  /** Saves the link typed; the new video, or undefined with `error` set. */
  const add = (): Video | undefined => {
    const youtubeId = parseYouTubeId(link);
    if (!youtubeId) {
      setError(t('videos.errorInvalid'));
      return;
    }
    if (videos.some((v) => v.youtubeId === youtubeId)) {
      setError(t('videos.errorDuplicate'));
      return;
    }
    if (!category) return;
    const video = addVideo({ youtubeId, categoryId: category.id });
    // Counted as tried, so the effect above doesn't fetch it a second time.
    retried.current.add(video.id);
    loadDetails(video);
    setLinkText('');
    setError(undefined);
    Keyboard.dismiss();
    toast({ message: t('videos.added') });
    return video;
  };

  const open = async (video: Video) => {
    try {
      await Linking.openURL(youTubeWatchUrl(video.youtubeId));
    } catch {
      toast({ message: t('videos.openError') });
    }
  };

  const remove = (video: Video) => {
    removeVideo(video.id);
    toast({
      message: t('videos.deleted'),
      actionLabel: t('common.undo'),
      onAction: () => restoreVideo(video),
    });
  };

  const linkTo = (video: Video, matchId: string | undefined) => {
    updateVideo(video.id, { matchId });
    toast({ message: matchId ? t('videos.linked') : t('videos.unlinked') });
  };

  return { category, videos, matches, link, setLink, error, add, open, remove, matchOf, linkTo };
}
