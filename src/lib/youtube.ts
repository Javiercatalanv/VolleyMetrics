/** YouTube video ids are always 11 characters from this alphabet. */
const ID = /^[A-Za-z0-9_-]{11}$/;

const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Pulls the video id out of anything a user is likely to paste: watch links,
 * youtu.be share links, Shorts, live and embed URLs — with or without the
 * scheme, and with extra parameters such as `&t=42s` or `?si=…`.
 * Returns null for anything that isn't a single YouTube video.
 *
 * Parsed by hand rather than with `URL`, whose React Native implementation has
 * historically lacked `hostname` and `searchParams`.
 */
export function parseYouTubeId(input: string): string | null {
  const match = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/?#]+)([^?#]*)(\?[^#]*)?/i.exec(input.trim());
  if (!match) return null;

  // Drop any credentials or port, so only the real host is compared.
  const host = match[1].toLowerCase().replace(/^.*@/, '').replace(/:\d+$/, '');
  const parts = match[2].split('/').filter(Boolean);
  const query = match[3] ?? '';

  let id: string | undefined;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    id = parts[0];
  } else if (HOSTS.has(host)) {
    if (parts[0] === 'watch') id = /[?&]v=([^&]*)/.exec(query)?.[1];
    else if (['shorts', 'live', 'embed', 'v'].includes(parts[0] ?? '')) id = parts[1];
  }

  return id && ID.test(id) ? id : null;
}

/** Opens in the YouTube app when it is installed, the browser otherwise. */
export const youTubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/**
 * `hqdefault` exists for every video (480×360). It is letterboxed to 4:3, so the
 * tile crops the bars off; that still leaves more pixels than `mqdefault`.
 */
export const youTubeThumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/**
 * Title and channel via YouTube's public oEmbed endpoint (no API key). Best
 * effort: returns null offline, on a private video, or after a few seconds.
 */
export async function fetchYouTubeDetails(
  id: string,
): Promise<{ title?: string; author?: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(youTubeWatchUrl(id))}`,
      { signal: controller.signal },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown; author_name?: unknown };
    return {
      title: typeof data.title === 'string' ? data.title : undefined,
      author: typeof data.author_name === 'string' ? data.author_name : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
