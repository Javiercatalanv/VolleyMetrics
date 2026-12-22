import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { TIMEOUTS_PER_SET, canScore, scoreForSet, timeoutsUsed } from '@/lib/live';
import { withSanction, withoutSanction } from '@/lib/sanctions';
import { upgradeLog } from '@/lib/rallies';
import { lineupNow, setPoints } from '@/lib/rotation';
import type {
  BestOf,
  LiveMatch,
  LivePoint,
  LiveSanction,
  LiveSubstitution,
  LossCause,
  PlayerPointKind,
  Reception,
  RotationBase,
  ServeEvaluation,
  Venue,
} from '@/types';

interface StartInput {
  categoryId: string;
  opponent: string;
  date: string;
  venue: Venue;
  competition?: string;
  bestOf: BestOf;
}

interface LiveState {
  live: LiveMatch | null;
  hydrated: boolean;

  start: (input: StartInput) => void;
  addPoint: (team: 'us' | 'them') => void;
  /** Removes the most recent point belonging to one side, within the current set. */
  removeLastFor: (team: 'us' | 'them') => void;
  attributeLast: (playerId: string, kind: PlayerPointKind) => void;
  /** Credits our last point in the current set to an opponent error: no player. */
  markOpponentError: () => void;
  /** Says why the opponent won their last point in the current set, and which of ours erred. */
  explainLastLost: (cause: LossCause, playerId?: string) => void;
  /** Says how any point came about, by its id: the desktop can go back to an earlier rally. */
  classifyPoint: (pointId: string, how: Pick<LivePoint, 'playerId' | 'kind' | 'cause'>) => void;
  /** Grades our reception of their serve in one rally, and who received it. */
  gradeReception: (pointId: string, reception: Reception) => void;
  /** Grades our serve in one rally; undefined clears it. */
  gradeServe: (pointId: string, evaluation: ServeEvaluation | undefined) => void;
  closeSet: () => void;
  discard: () => void;
  /** Records where both teams stand right now in the current set, and who serves. */
  setRotation: (input: Pick<RotationBase, 'serving' | 'us' | 'them' | 'libero' | 'liberoFor'>) => void;
  /** "Not now" on the current set's rotation prompt. */
  skipRotation: () => void;
  /**
   * Records one of our substitutions in the current set, already checked
   * against the rules (see `substitutionOptions`). Returns its id, for Undo.
   */
  substitute: (
    input: Pick<LiveSubstitution, 'out' | 'in' | 'injury' | 'sanction' | 'exceptional'>,
  ) => string | null;
  removeSubstitution: (id: string) => void;
  /**
   * Records a card in the current set. A penalty also gives the opponent its
   * point — and with it the serve, since the point is a rally they won.
   * Only while the set is being played: a card shown after its last point
   * counts in the next set (21.5), so the set must be closed first.
   * Returns its id, for Undo.
   */
  sanction: (input: Pick<LiveSanction, 'team' | 'kind' | 'member' | 'playerId' | 'number'>) => string | null;
  /** Takes a card back, with the point it gave. */
  removeSanction: (id: string) => void;
  /**
   * Records a timeout for one side in the current set: two each, and only while
   * the set is being played. Returns its id, for Undo.
   */
  timeout: (team: 'us' | 'them') => string | null;
  removeTimeout: (id: string) => void;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const update = (state: LiveState, patch: Partial<LiveMatch>) =>
  state.live ? { live: { ...state.live, ...patch } } : {};

/**
 * Says how one side's most recent point in the current set came about — how we
 * won ours, or why they won theirs. Classifying it again corrects it.
 */
const classifyLast = (
  state: LiveState,
  team: 'us' | 'them',
  how: Pick<LivePoint, 'playerId' | 'kind' | 'cause'>,
): Partial<LiveState> => {
  if (!state.live) return {};
  const index = state.live.closedSets;
  for (let i = state.live.points.length - 1; i >= 0; i -= 1) {
    const point = state.live.points[i];
    if (point.setIndex === index && point.team === team) {
      const points = [...state.live.points];
      points[i] = { ...point, ...how };
      return update(state, { points });
    }
  }
  return {};
};

export const useLiveStore = create<LiveState>()(
  persist(
    (set, get) => ({
      live: null,
      hydrated: false,

      start: (input) =>
        set({
          live: {
            ...input,
            id: newId(),
            startedAt: new Date().toISOString(),
            points: [],
            closedSets: 0,
          },
        }),

      addPoint: (team) =>
        set((state) => {
          // Guarded here too, so no stray tap can create a phantom extra set.
          if (!state.live || !canScore(state.live)) return {};
          const point: LivePoint = {
            id: newId(),
            team,
            setIndex: state.live.closedSets,
            at: new Date().toISOString(),
          };
          return update(state, { points: [...state.live.points, point] });
        }),

      removeLastFor: (team) =>
        set((state) => {
          if (!state.live) return {};
          const index = state.live.closedSets;
          for (let i = state.live.points.length - 1; i >= 0; i -= 1) {
            const point = state.live.points[i];
            if (point.setIndex === index && point.team === team) {
              const points = [...state.live.points];
              points.splice(i, 1);
              return update(state, { points });
            }
          }
          return {};
        }),

      attributeLast: (playerId, kind) => set((state) => classifyLast(state, 'us', { playerId, kind })),

      classifyPoint: (pointId, how) =>
        set((state) =>
          state.live
            ? update(state, {
                points: state.live.points.map((p) => (p.id === pointId ? { ...p, ...how } : p)),
              })
            : {},
        ),

      markOpponentError: () =>
        set((state) => classifyLast(state, 'us', { playerId: undefined, kind: 'opponentError' })),

      gradeReception: (pointId, reception) =>
        set((state) =>
          state.live
            ? update(state, {
                points: state.live.points.map((p) =>
                  p.id === pointId
                    ? { ...p, reception: reception.evaluation || reception.playerId ? reception : undefined }
                    : p,
                ),
              })
            : {},
        ),

      gradeServe: (pointId, evaluation) =>
        set((state) =>
          state.live
            ? update(state, {
                points: state.live.points.map((p) => {
                  if (p.id !== pointId) return p;
                  const { serve: _old, ...rest } = p;
                  return evaluation ? { ...rest, serve: evaluation } : rest;
                }),
              })
            : {},
        ),

      explainLastLost: (cause, playerId) =>
        set((state) => classifyLast(state, 'them', { cause, playerId })),

      closeSet: () =>
        set((state) => (state.live ? update(state, { closedSets: state.live.closedSets + 1 }) : {})),

      discard: () => set({ live: null }),

      setRotation: ({ serving, us, them, libero, liberoFor }) =>
        set((state) => {
          if (!state.live) return {};
          const setIndex = state.live.closedSets;
          const inSet = state.live.points.filter((p) => p.setIndex === setIndex);
          const base = {
            setIndex,
            // Anchored to the last point so far: later points replay on top of it.
            afterPointId: inSet[inSet.length - 1]?.id ?? null,
            afterCount: inSet.length,
            serving,
            us,
            them,
            ...(libero ? { libero, liberoFor } : {}),
          };
          return update(state, {
            rotations: [...(state.live.rotations ?? []).filter((r) => r.setIndex !== setIndex), base],
          });
        }),

      skipRotation: () =>
        set((state) =>
          state.live
            ? update(state, {
                rotationSkipped: [...(state.live.rotationSkipped ?? []), state.live.closedSets],
              })
            : {},
        ),

      substitute: ({ out, in: into, injury, sanction, exceptional }) => {
        const live = get().live;
        const lineup = live ? lineupNow(live) : undefined;
        // Guarded here too, so a double tap can't record the same change twice.
        if (!live || !lineup || !lineup.includes(out) || lineup.includes(into)) return null;
        const inSet = setPoints(live, live.closedSets);
        const substitution: LiveSubstitution = {
          id: newId(),
          setIndex: live.closedSets,
          afterPointId: inSet[inSet.length - 1]?.id ?? null,
          afterCount: inSet.length,
          out,
          in: into,
          ...(injury ? { injury } : {}),
          ...(sanction ? { sanction } : {}),
          ...(exceptional ? { exceptional } : {}),
        };
        set({ live: { ...live, substitutions: [...(live.substitutions ?? []), substitution] } });
        return substitution.id;
      },

      sanction: (input) => {
        const live = get().live;
        const result = live ? withSanction(live, input, newId) : null;
        if (!result) return null;
        set({ live: result.live });
        return result.id;
      },

      removeSanction: (id) => set((state) => (state.live ? { live: withoutSanction(state.live, id) } : {})),

      timeout: (team) => {
        const live = get().live;
        // Guarded here too, so a double tap can't spend two of the allowance at once.
        if (!live || !canScore(live) || timeoutsUsed(live, team, live.closedSets) >= TIMEOUTS_PER_SET)
          return null;
        const entry = {
          id: newId(),
          team,
          setIndex: live.closedSets,
          score: scoreForSet(live, live.closedSets),
        };
        set({ live: { ...live, timeouts: [...(live.timeouts ?? []), entry] } });
        return entry.id;
      },

      removeTimeout: (id) =>
        set((state) =>
          state.live
            ? update(state, { timeouts: (state.live.timeouts ?? []).filter((t) => t.id !== id) })
            : {},
        ),

      removeSubstitution: (id) =>
        set((state) =>
          state.live
            ? update(state, {
                substitutions: (state.live.substitutions ?? []).filter((s) => s.id !== id),
              })
            : {},
        ),
    }),
    {
      name: 'letuny.live.v1',
      storage: createJSONStorage(() => AsyncStorage),
      // v0 → v1: reception grades move to the six-code scale (# + ! − /).
      version: 1,
      migrate: (persisted) => {
        const saved = (persisted ?? {}) as { live?: LiveMatch | null };
        return { live: saved.live ? upgradeLog(saved.live) : null } as LiveState;
      },
      // Persisted so a backgrounded or killed app never loses a match in progress.
      partialize: ({ live }) => ({ live }),
      onRehydrateStorage: () => () => useLiveStore.setState({ hydrated: true }),
    },
  ),
);
