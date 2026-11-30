import { sanctionedOff } from '@/lib/sanctions';
import type { LiveMatch, LivePoint, Lineup, RallyLog, RotationBase } from '@/types';

export type Side = 'us' | 'them';

/** Court positions as drawn with the net at the top: front row, then back row. */
export const FRONT_ROW = [4, 3, 2] as const;
export const BACK_ROW = [5, 6, 1] as const;

export const emptyLineup = <T,>(): Lineup<T> => [null, null, null, null, null, null];

/**
 * One clockwise rotation: 2→1, 1→6, 6→5, 5→4, 4→3, 3→2. Index i holds
 * position i+1, so each position takes whoever stood one position higher.
 */
export const rotateOnce = <T,>(lineup: Lineup<T>): Lineup<T> =>
  lineup.map((_, i) => lineup[(i + 1) % 6]);

export const setPoints = (live: RallyLog, setIndex: number): LivePoint[] =>
  live.points.filter((p) => p.setIndex === setIndex);

export const rotationBaseFor = (live: RallyLog, setIndex: number) =>
  live.rotations?.find((r) => r.setIndex === setIndex);

export interface RotationState {
  serving: Side;
  /** The six regular players, by position. The Libero is never among them — see `libero`. */
  us: Lineup<string>;
  them: Lineup<string>;
  /** Clockwise rotations each side has made since the positions were entered. */
  rotations: Record<Side, number>;
  /** Our Libero, while on court: standing at `index` in place of `replacing`. */
  libero?: { playerId: string; index: number; replacing: string };
  /** Who the Libero comes on for now: whoever holds the chosen spots, substitutes included. */
  liberoFor?: string[];
}

/** Indexes of positions 1, 6 and 5: the back row. */
const BACK_ROW_INDEXES = [0, 5, 4];

/**
 * Who the Libero is on for at one moment of the set (FIVB 19.3). The Libero
 * replaces a chosen player whenever that player is in the back row — except
 * as our server, since the Libero may not serve: that player serves, and the
 * Libero comes on once the serve is lost. At position 4 (front row) the player
 * comes back. Only one at a time (19.1.3): a Libero already on stays on while
 * allowed, so the replacement doesn't bounce between players.
 *
 * `slots` says which starting spot each position holds, so the choice follows
 * the spot — a substitute for a middle blocker is replaced like the middle was.
 */
const liberoSlot = (
  state: RotationState,
  slots: number[],
  forSlots: number[],
  current: number | null,
): number | null => {
  const allowed = (slot: number) => {
    const index = slots.indexOf(slot);
    return (
      state.us[index] !== null &&
      BACK_ROW_INDEXES.includes(index) &&
      !(index === 0 && state.serving === 'us')
    );
  };
  if (current !== null && allowed(current)) return current;
  return forSlots.find(allowed) ?? null;
};

/**
 * Where an event anchored to a set's points sits: how many of the set's points
 * came before it. If the point it followed was removed, it falls back to the
 * count it had then.
 */
export const anchorIndex = (points: LivePoint[], afterPointId: string | null, afterCount: number) => {
  if (afterPointId === null) return 0;
  const index = points.findIndex((p) => p.id === afterPointId);
  return index >= 0 ? index + 1 : Math.min(afterCount, points.length);
};

/**
 * Replays the set from the entered positions. The rule: when the team that is
 * not serving wins the rally, it wins the serve back and rotates once. When the
 * serving team wins, nobody moves. A substitution puts the new player in the
 * exact spot of the one going off.
 */
export const rotationState = (
  live: RallyLog,
  base: RotationBase,
  /** Called before each rally is applied, with who serves it and where we stand. */
  onRally?: (point: LivePoint, serving: Side, state: RotationState) => void,
): RotationState => {
  const points = setPoints(live, base.setIndex);
  const start = anchorIndex(points, base.afterPointId, base.afterCount);

  // Ones made before the positions were entered are already in them.
  const substitutions = (live.substitutions ?? [])
    .filter((s) => s.setIndex === base.setIndex)
    .map((s) => ({ ...s, at: anchorIndex(points, s.afterPointId, s.afterCount) }))
    .filter((s) => s.at >= start)
    .sort((a, b) => a.at - b.at);

  const state: RotationState = {
    serving: base.serving,
    us: base.us,
    them: base.them,
    rotations: { us: 0, them: 0 },
  };

  // Which starting spot each position holds, rotated along with the players.
  let slots = [0, 1, 2, 3, 4, 5];
  // A Libero expelled or disqualified plays no more (19.4): whoever they stood in for stays on.
  const libero =
    base.libero && !base.us.includes(base.libero) && !sanctionedOff(live, base.setIndex).has(base.libero)
      ? base.libero
      : undefined;
  const forSlots = libero
    ? (base.liberoFor ?? []).map((id) => base.us.indexOf(id)).filter((slot) => slot >= 0)
    : [];
  let onFor: number | null = null;
  const checkLibero = () => {
    if (forSlots.length === 0) return;
    const wanted = liberoSlot(state, slots, forSlots, onFor);
    // A completed rally must separate two replacements (19.3.2.1): going off for
    // one player and coming on for another waits until after the next rally.
    onFor = onFor !== null && wanted !== null && wanted !== onFor ? null : wanted;
  };

  let next = 0;
  const substituteUpTo = (at: number) => {
    for (; next < substitutions.length && substitutions[next].at <= at; next += 1) {
      const { out, in: into } = substitutions[next];
      state.us = state.us.map((id) => (id === out ? into : id));
    }
  };
  // Where the Libero stands right now, read by `onRally` and kept at the end.
  const placeLibero = () => {
    if (libero && onFor !== null) {
      const index = slots.indexOf(onFor);
      state.libero = { playerId: libero, index, replacing: state.us[index]! };
    } else delete state.libero;
  };
  for (let i = start; i < points.length; i += 1) {
    substituteUpTo(i);
    // Where everyone stands for this rally, the Libero included.
    checkLibero();
    placeLibero();
    const point = points[i];
    onRally?.(point, state.serving, state);
    if (point.team === state.serving) continue;
    state[point.team] = rotateOnce(state[point.team]);
    if (point.team === 'us') slots = rotateOnce(slots) as number[];
    state.rotations[point.team] += 1;
    state.serving = point.team;
  }
  substituteUpTo(points.length);
  checkLibero();

  placeLibero();
  if (libero && forSlots.length > 0) {
    state.liberoFor = forSlots.flatMap((slot) => state.us[slots.indexOf(slot)] ?? []);
  }
  return state;
};

/**
 * Who is on court for us at each position: the regular players, with the
 * Libero standing in for whoever they're replacing.
 */
export const onCourt = (state: RotationState): Lineup<string> =>
  state.us.map((id, index) => (state.libero?.index === index ? state.libero.playerId : id));

/** The current set's rotation right now, when its positions are known. */
export const rotationNow = (live: LiveMatch) => {
  const base = rotationBaseFor(live, live.closedSets);
  return base ? rotationState(live, base) : undefined;
};

/** Our regular players right now, when the set's positions are known. */
export const lineupNow = (live: LiveMatch) => rotationNow(live)?.us;

/**
 * Our player who served the set's last rally, when we served it and the
 * positions are known — the one a serve error belongs to. A rally never
 * rotates the team that served it, so they are still in position 1.
 */
export const lastServer = (live: LiveMatch): string | undefined => {
  const base = rotationBaseFor(live, live.closedSets);
  const points = setPoints(live, live.closedSets);
  if (!base || points.length === 0) return undefined;
  const before = points[points.length - 2];
  const servedByUs = before
    ? before.team === 'us'
    : base.afterPointId === null && base.serving === 'us';
  return servedByUs ? (rotationState(live, base).us[0] ?? undefined) : undefined;
};

/**
 * Which of our players served each rally we served, by point id. A rally never
 * rotates the team that served it, so the server is whoever stands in position 1
 * as it begins. Only rallies after a set's positions were entered are known.
 */
export const serveCredits = (live: RallyLog): Map<string, string> => {
  const credits = new Map<string, string>();
  for (const base of live.rotations ?? []) {
    rotationState(live, base, (point, serving, state) => {
      const server = state.us[0];
      if (serving === 'us' && server) credits.set(point.id, server);
    });
  }
  return credits;
};

/** Who is serving for us right now, when it's us and the positions are known. */
export const currentServer = (live: LiveMatch): string | undefined => {
  const now = rotationNow(live);
  return now?.serving === 'us' ? (now.us[0] ?? undefined) : undefined;
};

/**
 * Everyone on court for us right now, the Libero included — substitutions and
 * rotation applied. Undefined unless all six positions are known: with gaps,
 * the one who scored might be someone the app can't place.
 */
export const playersOnCourt = (live: LiveMatch): string[] | undefined => {
  const now = rotationNow(live);
  if (!now) return undefined;
  const court = onCourt(now);
  return court.every((id) => id !== null) ? (court as string[]) : undefined;
};

/**
 * Who serves right now, when the points alone can tell: the winner of the last
 * rally in the set. Undefined before the set's first point.
 */
export const servingFromPoints = (live: LiveMatch, setIndex: number): Side | undefined => {
  const points = setPoints(live, setIndex);
  return points[points.length - 1]?.team;
};

/**
 * A good default for who serves first in a set: teams alternate each set, so
 * it's the team that did not serve first in the previous one — when that is known.
 * (The first and the deciding set go to a coin toss.)
 */
export const suggestedFirstServer = (live: LiveMatch, setIndex: number): Side | undefined => {
  const previous = rotationBaseFor(live, setIndex - 1);
  if (!previous || previous.afterPointId !== null) return undefined;
  return previous.serving === 'us' ? 'them' : 'us';
};

/** Whether a lineup has anyone in it at all. */
export const hasAnyone = <T,>(lineup: Lineup<T>) => lineup.some((slot) => slot !== null);
