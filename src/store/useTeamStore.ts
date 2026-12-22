import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { deviceLanguage } from '@/i18n';
import { translations } from '@/i18n/translations';
import { withTrackedValues } from '@/lib/physical';
import { withPositions } from '@/lib/positions';
import { withAllStats } from '@/lib/stats';
import { mergeClub, type ClubFile, type ImportCounts } from '@/lib/transfer';
import {
  assignToCategory,
  matchesIn,
  playersIn,
  videosIn,
  withoutCategory,
  type ClubData,
} from '@/lib/categories';
import {
  emptyStat,
  type Assessment,
  type Category,
  type Match,
  type Player,
  type PlayerMatchStat,
  type Video,
} from '@/types';

import { pruneRallyLogs, saveRallyLogs } from './rally-logs';
import { useSettingsStore } from './useSettingsStore';

/** Everything deleting a player removes besides the player: for Undo. */
export interface PlayerSnapshot {
  stats: { matchId: string; stat: PlayerMatchStat }[];
  /** The same player's line in each set of a match scored live. */
  setStats: { matchId: string; setIndex: number; stat: PlayerMatchStat }[];
  assessments: Assessment[];
}

interface TeamState extends ClubData {
  /** The category every tab is showing. */
  activeCategoryId: string;
  hydrated: boolean;

  setActiveCategory: (id: string) => void;
  addCategory: (name: string) => Category;
  renameCategory: (id: string, name: string) => void;
  /** Deletes the category with its matches and videos (see `withoutCategory`). */
  removeCategory: (id: string) => void;
  /** Puts back a snapshot taken before `removeCategory`, for Undo. */
  restoreClub: (snapshot: ClubData, activeCategoryId: string) => void;
  /**
   * Adds what's new in an imported file (see `mergeClub`), the rally logs of
   * its new matches included; returns what was added.
   */
  importClub: (incoming: ClubFile) => ImportCounts;

  addPlayer: (input: Omit<Player, 'id' | 'createdAt'>) => Player;
  updatePlayer: (id: string, patch: Partial<Omit<Player, 'id' | 'createdAt'>>) => void;
  removePlayer: (id: string) => void;
  /** Puts a deleted player back with what `snapshotPlayer` saved of them. */
  restorePlayer: (player: Player, snapshot: PlayerSnapshot) => void;

  addMatch: (input: Omit<Match, 'id' | 'createdAt'>) => Match;
  updateMatch: (id: string, patch: Partial<Omit<Match, 'id' | 'createdAt'>>) => void;
  removeMatch: (id: string) => void;
  restoreMatch: (match: Match) => void;

  addVideo: (input: Omit<Video, 'id' | 'createdAt'>) => Video;
  updateVideo: (id: string, patch: Partial<Pick<Video, 'title' | 'author' | 'matchId'>>) => void;
  removeVideo: (id: string) => void;
  restoreVideo: (video: Video) => void;

  addAssessment: (input: Omit<Assessment, 'id' | 'createdAt'>) => Assessment;
  updateAssessment: (id: string, patch: Partial<Pick<Assessment, 'date' | 'values' | 'notes'>>) => void;
  removeAssessment: (id: string) => void;
  restoreAssessment: (assessment: Assessment) => void;

}

const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const newCategory = (name: string): Category => ({
  id: newId(),
  name: name.trim(),
  createdAt: new Date().toISOString(),
});

/** Name of the category the app starts with, in the user's language. */
const starterCategoryName = () => {
  const preference = useSettingsStore.getState().language;
  return translations[preference === 'system' ? deviceLanguage() : preference]['categories.starter'];
};

/** Categories keep the order they were made in: that's how a club lists its squads. */
const byCreatedAsc = (a: Category, b: Category) => a.createdAt.localeCompare(b.createdAt);

/** Roster order: jersey number ascending, which is how a scoresheet reads. */
const byNumber = (a: Player, b: Player) => a.number - b.number;

/** Library order: newest first. */
const byCreatedDesc = (a: Video, b: Video) => b.createdAt.localeCompare(a.createdAt);

/** History order: most recent first. */
const byDateDesc = (a: Match, b: Match) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export const useTeamStore = create<TeamState>()(
  persist(
    (set, get) => ({
      categories: [],
      activeCategoryId: '',
      players: [],
      matches: [],
      // Older saves lack these keys; persist's merge keeps the empty defaults for them.
      videos: [],
      assessments: [],
      hydrated: false,

      setActiveCategory: (id) => set({ activeCategoryId: id }),

      addCategory: (name) => {
        const category = newCategory(name);
        set((state) => ({ categories: [...state.categories, category] }));
        return category;
      },

      renameCategory: (id, name) =>
        set((state) => ({
          categories: state.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)),
        })),

      removeCategory: (id) =>
        set((state) => {
          // The last category can't go: every player, match and video needs a home.
          if (state.categories.length <= 1) return {};
          const next = withoutCategory(state, id);
          return {
            ...next,
            activeCategoryId:
              state.activeCategoryId === id ? next.categories[0].id : state.activeCategoryId,
          };
        }),

      restoreClub: (snapshot, activeCategoryId) =>
        set({
          categories: [...snapshot.categories].sort(byCreatedAsc),
          players: [...snapshot.players].sort(byNumber),
          matches: [...snapshot.matches].sort(byDateDesc),
          videos: [...snapshot.videos].sort(byCreatedDesc),
          assessments: snapshot.assessments,
          activeCategoryId,
        }),

      importClub: (incoming) => {
        const { data, added, rallyLogs } = mergeClub(get(), incoming);
        get().restoreClub(data, get().activeCategoryId);
        // Their totals are already in; a log that fails to save leaves the matches whole.
        saveRallyLogs(rallyLogs).catch(() => {});
        return added;
      },

      addPlayer: (input) => {
        const player: Player = { ...input, id: newId(), createdAt: new Date().toISOString() };
        set((state) => ({ players: [...state.players, player].sort(byNumber) }));
        return player;
      },

      updatePlayer: (id, patch) =>
        set((state) => ({
          players: state.players.map((p) => (p.id === id ? { ...p, ...patch } : p)).sort(byNumber),
        })),

      removePlayer: (id) =>
        set((state) => ({
          players: state.players.filter((p) => p.id !== id),
          // Drop the player's stat lines too, so aggregates never reference a ghost.
          matches: state.matches.map((m) => ({
            ...m,
            stats: m.stats.filter((s) => s.playerId !== id),
            ...(m.setStats
              ? { setStats: m.setStats.map((set) => ({ ...set, stats: set.stats.filter((s) => s.playerId !== id) })) }
              : {}),
          })),
          assessments: state.assessments.filter((a) => a.playerId !== id),
        })),

      restorePlayer: (player, snapshot) =>
        set((state) => {
          const byMatch = new Map(snapshot.stats.map((s) => [s.matchId, s.stat]));
          return {
            players: [...state.players, player].sort(byNumber),
            assessments: [...state.assessments, ...snapshot.assessments],
            matches: state.matches.map((m) => {
              const stat = byMatch.get(m.id);
              const lines = snapshot.setStats.filter((s) => s.matchId === m.id);
              if (!stat && lines.length === 0) return m;
              return {
                ...m,
                ...(stat ? { stats: [...m.stats, stat] } : {}),
                ...(m.setStats && lines.length > 0
                  ? {
                      setStats: m.setStats.map((set, index) => {
                        const line = lines.find((l) => l.setIndex === index);
                        return line ? { ...set, stats: [...set.stats, line.stat] } : set;
                      }),
                    }
                  : {}),
              };
            }),
          };
        }),

      addMatch: (input) => {
        const match: Match = { ...input, id: newId(), createdAt: new Date().toISOString() };
        set((state) => ({ matches: [...state.matches, match].sort(byDateDesc) }));
        return match;
      },

      updateMatch: (id, patch) =>
        set((state) => ({
          matches: state.matches.map((m) => (m.id === id ? { ...m, ...patch } : m)).sort(byDateDesc),
        })),

      removeMatch: (id) => set((state) => ({ matches: state.matches.filter((m) => m.id !== id) })),

      restoreMatch: (match) =>
        set((state) => ({ matches: [...state.matches, match].sort(byDateDesc) })),

      addVideo: (input) => {
        const video: Video = { ...input, id: newId(), createdAt: new Date().toISOString() };
        set((state) => ({ videos: [video, ...state.videos] }));
        return video;
      },

      updateVideo: (id, patch) =>
        set((state) => ({ videos: state.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) })),

      removeVideo: (id) => set((state) => ({ videos: state.videos.filter((v) => v.id !== id) })),

      restoreVideo: (video) =>
        set((state) => ({ videos: [...state.videos, video].sort(byCreatedDesc) })),

      addAssessment: (input) => {
        const assessment: Assessment = { ...input, id: newId(), createdAt: new Date().toISOString() };
        set((state) => ({ assessments: [...state.assessments, assessment] }));
        return assessment;
      },

      updateAssessment: (id, patch) =>
        set((state) => ({
          assessments: state.assessments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),

      removeAssessment: (id) =>
        set((state) => ({ assessments: state.assessments.filter((a) => a.id !== id) })),

      restoreAssessment: (assessment) =>
        set((state) => ({ assessments: [...state.assessments, assessment] })),
    }),
    {
      name: 'letuny.team.v1',
      storage: createJSONStorage(() => AsyncStorage),
      // Bump with a matching `migrate` step whenever the saved shape changes.
      version: 9,
      // Steps run in order, so a save from any older version walks up to today's.
      migrate: (persisted, version) => {
        let saved = (persisted ?? {}) as Partial<TeamState>;
        if (version < 1) {
          // v0 → v1: categories arrive; everything already saved joins the first one.
          const category = newCategory(starterCategoryName());
          saved = {
            ...saved,
            ...assignToCategory(
              {
                players: saved.players ?? [],
                matches: saved.matches ?? [],
                videos: saved.videos ?? [],
                assessments: saved.assessments ?? [],
              },
              category,
            ),
            activeCategoryId: category.id,
          };
        }
        if (version < 2) {
          // v1 → v2: one `position` per player becomes a list of `positions`.
          saved = { ...saved, players: (saved.players ?? []).map(withPositions) };
        }
        if (version < 3) {
          // v2 → v3: jump tests (CMJ, SJ) are no longer tracked; drop their values,
          // and any session that measured nothing else.
          saved = {
            ...saved,
            assessments: (saved.assessments ?? []).flatMap((a) => withTrackedValues(a) ?? []),
          };
        }
        if (version < 8) {
          // v3 → v4: tips join the stat line; v4 → v5: set errors and faults do;
          // v5 → v6: receptions by grade (#, +, −); v6 → v7: block-outs ("usas");
          // v7 → v8: receptions regular (!) and over (/).
          // Lines saved before start at zero for whatever they lack.
          saved = {
            ...saved,
            matches: (saved.matches ?? []).map((m) => ({
              ...m,
              stats: m.stats.map(withAllStats),
              ...(m.setStats
                ? { setStats: m.setStats.map((set) => ({ ...set, stats: set.stats.map(withAllStats) })) }
                : {}),
            })),
          };
        }
        if (version < 9) {
          // v8 → v9: the defensive specialist is gone; those players are Liberos.
          saved = { ...saved, players: (saved.players ?? []).map(withPositions) };
        }
        return saved;
      },
      partialize: ({ categories, activeCategoryId, players, matches, videos, assessments }) => ({
        categories,
        activeCategoryId,
        players,
        matches,
        videos,
        assessments,
      }),
      onRehydrateStorage: () => (_state, error) => {
        const { categories, activeCategoryId, matches } = useTeamStore.getState();
        // Only once the club was really read: an unreadable save must not cost the logs.
        if (!error) pruneRallyLogs(new Set(matches.map((m) => m.id))).catch(() => {});
        // A fresh install starts with one category, so nothing ever lacks a home;
        // and the selection always points at a category that still exists.
        if (categories.length === 0) {
          const category = newCategory(starterCategoryName());
          useTeamStore.setState({ categories: [category], activeCategoryId: category.id });
        } else if (!categories.some((c) => c.id === activeCategoryId)) {
          useTeamStore.setState({ activeCategoryId: categories[0].id });
        }
        useTeamStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Every rostered player gets a stat line; missing ones default to zeroes. */
export const statLineFor = (match: Match, playerId: string): PlayerMatchStat =>
  match.stats.find((s) => s.playerId === playerId) ?? emptyStat(playerId);

/** Take this right before `removePlayer`, so Undo can put everything back. */
export const snapshotPlayer = (playerId: string): PlayerSnapshot => {
  const { matches, assessments } = useTeamStore.getState();
  return {
    stats: matches
      .filter((m) => m.stats.some((s) => s.playerId === playerId))
      .map((m) => ({ matchId: m.id, stat: statLineFor(m, playerId) })),
    setStats: matches.flatMap((m) =>
      (m.setStats ?? []).flatMap((set, setIndex) => {
        const stat = set.stats.find((s) => s.playerId === playerId);
        return stat ? [{ matchId: m.id, setIndex, stat }] : [];
      }),
    ),
    assessments: assessments.filter((a) => a.playerId === playerId),
  };
};

// --- The selected category -------------------------------------------------
// Each hook selects the raw arrays and filters in a memo: a selector returning a
// fresh array would re-render forever.

export function useActiveCategory(): Category | undefined {
  const categories = useTeamStore((s) => s.categories);
  const activeId = useTeamStore((s) => s.activeCategoryId);
  return categories.find((c) => c.id === activeId) ?? categories[0];
}

/** Players on the selected category's roster. */
export function useCategoryPlayers() {
  const players = useTeamStore((s) => s.players);
  const activeId = useActiveCategory()?.id ?? '';
  return useMemo(() => playersIn(players, activeId), [players, activeId]);
}

export function useCategoryMatches() {
  const matches = useTeamStore((s) => s.matches);
  const activeId = useActiveCategory()?.id ?? '';
  return useMemo(() => matchesIn(matches, activeId), [matches, activeId]);
}

export function useCategoryVideos() {
  const videos = useTeamStore((s) => s.videos);
  const activeId = useActiveCategory()?.id ?? '';
  return useMemo(() => videosIn(videos, activeId), [videos, activeId]);
}
