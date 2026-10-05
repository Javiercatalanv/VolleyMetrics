import type { Assessment, Category, Match, Player, Video } from '@/types';

export const MAX_CATEGORY_NAME = 30;

/** The club's data as the team store keeps it. */
export interface ClubData {
  categories: Category[];
  players: Player[];
  matches: Match[];
  videos: Video[];
  /** Physical tests. They belong to a player, not a category. */
  assessments: Assessment[];
}

/** The roster of one category. */
export const playersIn = (players: Player[], categoryId: string) =>
  players.filter((p) => p.categoryIds.includes(categoryId));

export const matchesIn = (matches: Match[], categoryId: string) =>
  matches.filter((m) => m.categoryId === categoryId);

export const videosIn = (videos: Video[], categoryId: string) =>
  videos.filter((v) => v.categoryId === categoryId);

/** Case- and space-insensitive, so "Sub 18" and "sub18 " count as the same name. */
const nameKey = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, '');

export const isCategoryNameTaken = (categories: Category[], name: string, exceptId?: string) =>
  categories.some((c) => c.id !== exceptId && nameKey(c.name) === nameKey(name));

export const categoryNamed = (categories: Category[], name: string) =>
  categories.find((c) => nameKey(c.name) === nameKey(name));

/**
 * Saves from before categories existed: everything moves into one starting
 * category, so the app looks exactly as it did until a second one is made.
 */
export const assignToCategory = (
  data: Omit<ClubData, 'categories'>,
  category: Category,
): ClubData => ({
  ...data,
  categories: [category],
  players: data.players.map((p) => ({ ...p, categoryIds: p.categoryIds ?? [category.id] })),
  matches: data.matches.map((m) => ({ ...m, categoryId: m.categoryId ?? category.id })),
  videos: data.videos.map((v) => ({ ...v, categoryId: v.categoryId ?? category.id })),
});

/**
 * Deleting a category takes its matches and videos with it. Players only leave
 * that roster — unless it was their only one, in which case they go too, since a
 * player on no roster could never be seen again.
 */
export const withoutCategory = (data: ClubData, categoryId: string): ClubData => {
  const players = data.players
    .map((p) => ({ ...p, categoryIds: p.categoryIds.filter((id) => id !== categoryId) }))
    .filter((p) => p.categoryIds.length > 0);
  const kept = new Set(players.map((p) => p.id));

  return {
    categories: data.categories.filter((c) => c.id !== categoryId),
    players,
    matches: data.matches
      .filter((m) => m.categoryId !== categoryId)
      // Stat lines of deleted players would otherwise count toward nobody.
      .map((m) => ({ ...m, stats: m.stats.filter((s) => kept.has(s.playerId)) })),
    videos: data.videos.filter((v) => v.categoryId !== categoryId),
    assessments: data.assessments.filter((a) => kept.has(a.playerId)),
  };
};

/** What deleting a category would remove, for the confirmation message. */
export const categoryFootprint = (data: ClubData, categoryId: string) => ({
  matches: matchesIn(data.matches, categoryId).length,
  videos: videosIn(data.videos, categoryId).length,
  /** Players who are only on this roster, and so would be deleted with it. */
  onlyHere: data.players.filter(
    (p) => p.categoryIds.length === 1 && p.categoryIds[0] === categoryId,
  ).length,
});
