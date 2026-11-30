import { assignToCategory, categoryNamed, type ClubData } from '@/lib/categories';
import { withTrackedValues } from '@/lib/physical';
import { withPositions } from '@/lib/positions';
import { RECEPTION_CODES, SERVE_CODES } from '@/lib/reception';
import { logPlayerIds, mapLogPlayers, upgradePoint } from '@/lib/rallies';
import { withAllStats } from '@/lib/stats';
import {
  EVALUATIONS,
  SKILLS,
  type Assessment,
  type Category,
  type LivePoint,
  type LiveSanction,
  type LiveSubstitution,
  type LiveTimeout,
  type Match,
  type Player,
  type PlayerMatchStat,
  type RallyLog,
  type RotationBase,
  type Sanction,
  type SetScore,
  type SetStats,
  type Timeout,
  type Video,
} from '@/types';

/**
 * The tag inside every exported file. It predates the name VolleyMetrics and
 * stays as it is: files people already have must keep importing.
 */
export const BACKUP_FORMAT = 'letuny.backup';
/**
 * 2: adds categories, and a category on every player, match and video.
 * 3: adds tips to every stat line, and opponent errors to matches.
 * 4: adds set errors and faults to every stat line, and the causes of the
 *    opponent's points to matches.
 * 5: adds the cards shown during a match.
 * 6: adds receptions by grade (doble positiva, positiva, negativa) to every stat line.
 * 7: adds block-outs ("usas") to every stat line, and the rival's as a cause.
 * 8: adds the stats of each set to matches scored live.
 * 9: adds the rally log of matches scored live (`rallyLogs`).
 * 10: receptions on the six-code scale — regular (!) and over (/) join the stat
 *     line, and logs grade receptions and our serves by code.
 */
export const BACKUP_VERSION = 10;

/** Club data as it travels in a file: with the rally logs of its matches, by match id. */
export interface ClubFile extends ClubData {
  rallyLogs?: Record<string, RallyLog>;
}

/**
 * The file a backup or a shared match is saved as. A shared match is the same
 * shape, holding only that match, its category and the players in it.
 */
export interface Backup extends ClubFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
}

export const toBackup = (data: ClubFile): Backup => ({
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  exportedAt: new Date().toISOString(),
  categories: data.categories,
  players: data.players,
  matches: data.matches,
  videos: data.videos,
  assessments: data.assessments,
  ...(data.rallyLogs && Object.keys(data.rallyLogs).length > 0 ? { rallyLogs: data.rallyLogs } : {}),
});

/**
 * One match, with what it needs to make sense on someone else's phone: its
 * category, its rally log when it has one, and the players who have a stat
 * line in it or appear in the log — listed only on that category's roster.
 * Physical tests and videos stay behind.
 */
export const matchBundle = (data: ClubData, matchId: string, log?: RallyLog | null): ClubFile | null => {
  const match = data.matches.find((m) => m.id === matchId);
  const category = data.categories.find((c) => c.id === match?.categoryId);
  if (!match || !category) return null;
  // Who played, who was shown a card (even from the bench), and who stood on court.
  const inMatch = new Set([
    ...match.stats.map((s) => s.playerId),
    ...(match.sanctions ?? []).flatMap((s) => s.playerId ?? []),
    ...(log ? logPlayerIds(log) : []),
  ]);
  return {
    categories: [category],
    players: data.players
      .filter((p) => inMatch.has(p.id))
      .map((p) => ({ ...p, categoryIds: [category.id] })),
    matches: [match],
    videos: [],
    assessments: [],
    ...(log ? { rallyLogs: { [match.id]: log } } : {}),
  };
};

export type ImportError = 'invalid' | 'newer';

export class BackupError extends Error {
  constructor(readonly reason: ImportError) {
    super(reason);
  }
}

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

// --- Checking what a file holds ----------------------------------------------
// A file can be hand-edited, cut short or written by something else entirely, so
// nothing inside it is trusted until it has been checked here. A record that
// can't stand on its own is left out; the rest of the file still imports.

type Loose = Record<string, unknown>;
const isRecord = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
/** Text where the app expects text; missing dates and notes fall back to empty. */
const str = (value: unknown) => (typeof value === 'string' ? value : '');

const validCategory = (raw: unknown): Category | null =>
  isRecord(raw) && isText(raw.id) && isText(raw.name)
    ? { ...raw, id: raw.id, name: raw.name, createdAt: str(raw.createdAt) }
    : null;

const validPlayer = (raw: unknown): Player | null => {
  if (!isRecord(raw) || !isText(raw.id) || !isCount(raw.number)) return null;
  const categoryIds = list<unknown>(raw.categoryIds).filter(isText);
  // A player on no roster could never be seen again.
  if (categoryIds.length === 0) return null;
  return {
    ...(raw as unknown as Player),
    name: str(raw.name),
    categoryIds,
    active: raw.active !== false,
    createdAt: str(raw.createdAt),
  };
};

const validSet = (raw: unknown): SetScore | null =>
  isRecord(raw) && isCount(raw.us) && isCount(raw.them) ? { us: raw.us, them: raw.them } : null;

const validStat = (raw: unknown): PlayerMatchStat | null =>
  isRecord(raw) && isText(raw.playerId) ? withAllStats(raw as unknown as PlayerMatchStat) : null;

const validSetStats = (raw: unknown): SetStats | null => {
  if (!isRecord(raw)) return null;
  return {
    stats: list<unknown>(raw.stats).flatMap((s) => validStat(s) ?? []),
    ...(isCount(raw.opponentErrors) ? { opponentErrors: raw.opponentErrors } : {}),
    ...(isRecord(raw.pointsLost) ? { pointsLost: raw.pointsLost as SetStats['pointsLost'] } : {}),
  };
};

const validTimeouts = (raw: unknown[]): Timeout[] =>
  raw.flatMap((t) => {
    if (!isRecord(t) || (t.team !== 'us' && t.team !== 'them') || !isCount(t.setIndex)) return [];
    const score = validSet(t.score);
    return score ? [{ team: t.team, setIndex: t.setIndex, score }] : [];
  });

const validMatch = (raw: unknown): Match | null => {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.categoryId)) return null;
  const { opponentErrors, pointsLost, sanctions, setStats, timeouts, ...rest } = raw;
  const sets = list<unknown>(raw.sets).flatMap((s) => validSet(s) ?? []);
  // Per-set stats only mean something lined up with the sets they belong to.
  const perSet = list<unknown>(setStats).map(validSetStats);
  return {
    ...(rest as unknown as Match),
    opponent: str(raw.opponent),
    date: str(raw.date),
    sets,
    stats: list<unknown>(raw.stats).flatMap((s) => validStat(s) ?? []),
    // Optional fields keep their place only if they have the shape the app reads.
    ...(isCount(opponentErrors) ? { opponentErrors } : {}),
    ...(isRecord(pointsLost) ? { pointsLost: pointsLost as Match['pointsLost'] } : {}),
    ...(perSet.length > 0 && perSet.length === sets.length && perSet.every(Boolean) ? { setStats: perSet as SetStats[] } : {}),
    ...(Array.isArray(timeouts) && validTimeouts(timeouts).length > 0
      ? { timeouts: validTimeouts(timeouts) }
      : {}),
    ...(Array.isArray(sanctions) ? { sanctions: sanctions.filter(isRecord) as unknown as Sanction[] } : {}),
    createdAt: str(raw.createdAt),
  };
};

const validVideo = (raw: unknown): Video | null =>
  isRecord(raw) && isText(raw.id) && isText(raw.categoryId) && isText(raw.youtubeId)
    ? {
        ...(raw as unknown as Video),
        matchId: isText(raw.matchId) ? raw.matchId : undefined,
        createdAt: str(raw.createdAt),
      }
    : null;

const validAssessment = (raw: unknown): Assessment | null =>
  isRecord(raw) && isText(raw.id) && isText(raw.playerId) && isRecord(raw.values)
    ? { ...(raw as unknown as Assessment), date: str(raw.date), createdAt: str(raw.createdAt) }
    : null;

// A rally log is replayed as a whole — score, server, rotation — so it's kept
// only if every record in it checks out. A match whose log doesn't still
// imports, with its totals.

const isSide = (value: unknown) => value === 'us' || value === 'them';
const isIndex = (value: unknown): value is number =>
  isCount(value) && Number.isInteger(value) && value >= 0;
const isOptText = (value: unknown) => value === undefined || isText(value);
const isAnchor = (raw: Loose) =>
  isIndex(raw.setIndex) && isIndex(raw.afterCount) && (raw.afterPointId === null || isText(raw.afterPointId));
const isLineup = (value: unknown) =>
  Array.isArray(value) && value.length === 6 && value.every((slot) => slot === null || isText(slot));
const allValid = (value: unknown, valid: (raw: Loose) => boolean) =>
  value === undefined || (Array.isArray(value) && value.every((v) => isRecord(v) && valid(v)));

const validAction = (raw: Loose) =>
  isText(raw.id) &&
  isSide(raw.team) &&
  (SKILLS as readonly unknown[]).includes(raw.skill) &&
  (EVALUATIONS as readonly unknown[]).includes(raw.evaluation) &&
  isOptText(raw.playerId) &&
  isOptText(raw.number);

const validPoint = (raw: Loose) =>
  isText(raw.id) &&
  isSide(raw.team) &&
  isIndex(raw.setIndex) &&
  isOptText(raw.playerId) &&
  (raw.reception === undefined ||
    (isRecord(raw.reception) &&
      isOptText(raw.reception.playerId) &&
      (raw.reception.evaluation === undefined ||
        (RECEPTION_CODES as readonly unknown[]).includes(raw.reception.evaluation)))) &&
  (raw.serve === undefined || (SERVE_CODES as readonly unknown[]).includes(raw.serve)) &&
  allValid(raw.actions, validAction);

const validBase = (raw: Loose) =>
  isAnchor(raw) && isSide(raw.serving) && isLineup(raw.us) && isLineup(raw.them) && isOptText(raw.libero);

const validSubstitution = (raw: Loose) => isText(raw.id) && isAnchor(raw) && isText(raw.out) && isText(raw.in);

const validCard = (raw: Loose) =>
  isText(raw.id) && isAnchor(raw) && isSide(raw.team) && isText(raw.kind) && isText(raw.member) && isOptText(raw.playerId);

const validLiveTimeout = (raw: Loose) =>
  isText(raw.id) && isSide(raw.team) && isIndex(raw.setIndex) && !!validSet(raw.score);

export const validRallyLog = (raw: unknown): RallyLog | null => {
  // Logs from before the six-code scale are read on it.
  const points =
    isRecord(raw) && Array.isArray(raw.points) && raw.points.every(isRecord)
      ? raw.points.map((p) => upgradePoint(p as unknown as LivePoint))
      : null;
  if (
    !isRecord(raw) ||
    (raw.bestOf !== 3 && raw.bestOf !== 5) ||
    !isIndex(raw.closedSets) ||
    !points ||
    !allValid(points, validPoint) ||
    !allValid(raw.rotations, validBase) ||
    !allValid(raw.substitutions, validSubstitution) ||
    !allValid(raw.sanctions, validCard) ||
    !allValid(raw.timeouts, validLiveTimeout)
  ) {
    return null;
  }
  return {
    bestOf: raw.bestOf,
    closedSets: raw.closedSets,
    points,
    ...(raw.rotations ? { rotations: raw.rotations as RotationBase[] } : {}),
    ...(raw.substitutions ? { substitutions: raw.substitutions as LiveSubstitution[] } : {}),
    ...(raw.sanctions ? { sanctions: raw.sanctions as LiveSanction[] } : {}),
    ...(raw.timeouts ? { timeouts: raw.timeouts as LiveTimeout[] } : {}),
  };
};

/**
 * How a finished match's rally log is saved on the device. Bump with a step in
 * `validRallyLog` whenever the shape changes, as the stores do.
 * 2: receptions graded by code (# + ! − /) instead of by name.
 */
export const RALLY_LOG_VERSION = 2;

export const encodeRallyLog = (log: RallyLog) => JSON.stringify({ version: RALLY_LOG_VERSION, log });

/** The saved log, checked; null if it's unreadable or from a newer app. */
export const decodeRallyLog = (text: string | null): RallyLog | null => {
  if (!text) return null;
  try {
    const saved = JSON.parse(text);
    if (!isRecord(saved) || !isCount(saved.version) || saved.version > RALLY_LOG_VERSION) return null;
    return validRallyLog(saved.log);
  } catch {
    return null;
  }
};

/** Keeps the first of any records sharing an id: two of them would collide in the store. */
const unique = <T extends { id: string }>(records: T[]) => {
  const seen = new Set<string>();
  return records.filter((r) => !seen.has(r.id) && !!seen.add(r.id));
};

/**
 * Reads a backup or shared-match file into club data, upgrading older files the
 * way the store upgrades older saves. `starter` names the category that files
 * from before categories are put in. Throws `BackupError` if it can't be read.
 */
export const parseBackup = (text: string, starter: () => Category): ClubFile => {
  let raw: Partial<Backup>;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('invalid');
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT || typeof raw.version !== 'number') {
    throw new BackupError('invalid');
  }
  if (raw.version > BACKUP_VERSION) throw new BackupError('newer');

  // Records that aren't objects are dropped up front, so the upgrades below can read them.
  const records = (value: unknown) => list<unknown>(value).filter(isRecord);
  let data = {
    categories: records(raw.categories),
    players: records(raw.players),
    matches: records(raw.matches),
    videos: records(raw.videos),
    assessments: records(raw.assessments),
  } as unknown as ClubData;
  if (raw.version < 2) {
    const { categories, ...rest } = data;
    data = assignToCategory(rest, starter());
  }

  const categories = unique(data.categories.flatMap((c) => validCategory(c) ?? []));
  const known = new Set(categories.map((c) => c.id));
  // Anything filed under a category the file doesn't hold has nowhere to live.
  const players = unique(
    data.players.flatMap((p) => {
      const player = validPlayer(p);
      if (!player) return [];
      const categoryIds = player.categoryIds.filter((id) => known.has(id));
      return categoryIds.length > 0 ? [withPositions({ ...player, categoryIds })] : [];
    }),
  );
  const matches = unique(data.matches.flatMap((m) => validMatch(m) ?? [])).filter((m) => known.has(m.categoryId));
  // Logs only of matches the file holds, and only those that check out.
  const rallyLogs: Record<string, RallyLog> = {};
  if (isRecord(raw.rallyLogs)) {
    for (const match of matches) {
      const log = validRallyLog(raw.rallyLogs[match.id]);
      if (log) rallyLogs[match.id] = log;
    }
  }
  return {
    categories,
    players,
    matches,
    ...(Object.keys(rallyLogs).length > 0 ? { rallyLogs } : {}),
    videos: unique(data.videos.flatMap((v) => validVideo(v) ?? [])).filter((v) => known.has(v.categoryId)),
    assessments: unique(data.assessments.flatMap((a) => validAssessment(a) ?? [])).flatMap(
      (a) => withTrackedValues(a) ?? [],
    ),
  };
};

export interface ImportCounts {
  categories: number;
  players: number;
  matches: number;
  videos: number;
  assessments: number;
}

const playerKey = (p: Player) => `${p.number}|${p.name.trim().toLocaleLowerCase()}`;

/**
 * Adds what's new in `incoming` to `current`, never replacing or removing
 * anything: importing a file someone shared can't cost the user their own data,
 * and importing it twice adds nothing the second time.
 *
 * Two coaches of one club each make their own "Sub18" and their own players, so
 * those are matched by meaning rather than id: a category by name, a player by
 * name and jersey number within the same category.
 */
export const mergeClub = (
  current: ClubData,
  incoming: ClubFile,
): {
  data: ClubData;
  added: ImportCounts;
  /** The logs of the matches added, with their players' ids as this phone knows them. */
  rallyLogs: Record<string, RallyLog>;
} => {
  // --- categories: same id, or same name, is the same category
  const categoryId = new Map<string, string>();
  const categories = [...current.categories];
  for (const c of incoming.categories) {
    const existing = categories.find((e) => e.id === c.id) ?? categoryNamed(categories, c.name);
    if (existing) categoryId.set(c.id, existing.id);
    else {
      categories.push(c);
      categoryId.set(c.id, c.id);
    }
  }
  const mapCategory = (id: string) => categoryId.get(id) ?? (categories.some((c) => c.id === id) ? id : undefined);

  // --- players: same id, or same name and number on a shared roster
  const playerId = new Map<string, string>();
  const players = current.players.map((p) => ({ ...p }));
  let playersAdded = 0;
  for (const p of incoming.players) {
    const categoryIds = p.categoryIds.flatMap((id) => mapCategory(id) ?? []);
    if (categoryIds.length === 0) continue;
    const existing =
      players.find((e) => e.id === p.id) ??
      players.find(
        (e) => playerKey(e) === playerKey(p) && e.categoryIds.some((id) => categoryIds.includes(id)),
      );
    if (existing) {
      playerId.set(p.id, existing.id);
      existing.categoryIds = [...new Set([...existing.categoryIds, ...categoryIds])];
    } else {
      players.push({ ...p, categoryIds });
      playerId.set(p.id, p.id);
      playersAdded += 1;
    }
  }
  const known = new Set(players.map((p) => p.id));
  const mapPlayer = (id: string) => playerId.get(id) ?? (known.has(id) ? id : undefined);

  // --- everything else only arrives, by id, once its category or player is there
  const matchIds = new Set(current.matches.map((m) => m.id));
  const newMatches = incoming.matches.flatMap((m) => {
    const category = mapCategory(m.categoryId);
    if (!category || matchIds.has(m.id)) return [];
    matchIds.add(m.id);
    const stats = m.stats.flatMap((s) => {
      const id = mapPlayer(s.playerId);
      return id ? [{ ...s, playerId: id }] : [];
    });
    const sanctions = m.sanctions?.map(({ playerId, ...card }) => {
      const id = playerId ? mapPlayer(playerId) : undefined;
      return id ? { ...card, playerId: id } : card;
    });
    const setStats = m.setStats?.map((set) => ({
      ...set,
      stats: set.stats.flatMap((s) => {
        const id = mapPlayer(s.playerId);
        return id ? [{ ...s, playerId: id }] : [];
      }),
    }));
    return [
      {
        ...m,
        categoryId: category,
        stats,
        ...(setStats ? { setStats } : {}),
        ...(sanctions ? { sanctions } : {}),
      },
    ];
  });

  const rallyLogs: Record<string, RallyLog> = {};
  for (const m of newMatches) {
    const log = incoming.rallyLogs?.[m.id];
    if (log) rallyLogs[m.id] = mapLogPlayers(log, mapPlayer);
  }

  const videoIds = new Set(current.videos.map((v) => v.id));
  const newVideos = incoming.videos.flatMap((v) => {
    const category = mapCategory(v.categoryId);
    if (!category || videoIds.has(v.id)) return [];
    videoIds.add(v.id);
    return [{ ...v, categoryId: category }];
  });
  // A link to a match this phone doesn't have would point at nothing: drop it.
  const everyMatchId = new Set([...current.matches, ...newMatches].map((m) => m.id));
  for (const v of newVideos) {
    if (v.matchId && !everyMatchId.has(v.matchId)) v.matchId = undefined;
  }

  const assessmentIds = new Set(current.assessments.map((a) => a.id));
  const newAssessments = incoming.assessments.flatMap((a) => {
    const player = mapPlayer(a.playerId);
    if (!player || assessmentIds.has(a.id)) return [];
    assessmentIds.add(a.id);
    return [{ ...a, playerId: player }];
  });

  return {
    data: {
      categories,
      players,
      matches: [...current.matches, ...newMatches],
      videos: [...current.videos, ...newVideos],
      assessments: [...current.assessments, ...newAssessments],
    },
    added: {
      categories: categories.length - current.categories.length,
      players: playersAdded,
      matches: newMatches.length,
      videos: newVideos.length,
      assessments: newAssessments.length,
    },
    rallyLogs,
  };
};

export const addedNothing = (added: ImportCounts) => Object.values(added).every((n) => n === 0);
