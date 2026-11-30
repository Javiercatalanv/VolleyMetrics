import AsyncStorage from '@react-native-async-storage/async-storage';

import { decodeRallyLog, encodeRallyLog } from '@/lib/transfer';
import type { RallyLog } from '@/types';

/**
 * The rally log of each finished match, in a storage key of its own: read only
 * when a match's rallies are needed, and never rewritten with the rest of the
 * club on every change. The match itself, with its totals, stays in the team
 * store — a match without a log (entered by hand, or saved before logs were
 * kept) is a complete match all the same.
 */
const PREFIX = 'letuny.rallies.';
const keyOf = (matchId: string) => `${PREFIX}${matchId}`;

export const saveRallyLog = (matchId: string, log: RallyLog) =>
  AsyncStorage.setItem(keyOf(matchId), encodeRallyLog(log));

export const saveRallyLogs = async (logs: Record<string, RallyLog>) => {
  const entries = Object.entries(logs).map(([id, log]): [string, string] => [keyOf(id), encodeRallyLog(log)]);
  if (entries.length > 0) await AsyncStorage.multiSet(entries);
};

/** The match's log; null if it has none, or it can't be read. */
export const loadRallyLog = async (matchId: string) => decodeRallyLog(await AsyncStorage.getItem(keyOf(matchId)));

/** The logs of these matches, by match id; matches without one are left out. */
export const loadRallyLogs = async (matchIds: string[]): Promise<Record<string, RallyLog>> => {
  if (matchIds.length === 0) return {};
  const logs: Record<string, RallyLog> = {};
  for (const [key, text] of await AsyncStorage.multiGet(matchIds.map(keyOf))) {
    const log = decodeRallyLog(text);
    if (log) logs[key.slice(PREFIX.length)] = log;
  }
  return logs;
};

/**
 * Removes the logs of matches that no longer exist. Deleting a match leaves its
 * log in place, so Undo can bring the match back whole; this runs once the club
 * has been read at launch, when no Undo is pending.
 */
export const pruneRallyLogs = async (matchIds: ReadonlySet<string>) => {
  const orphans = (await AsyncStorage.getAllKeys()).filter(
    (key) => key.startsWith(PREFIX) && !matchIds.has(key.slice(PREFIX.length)),
  );
  if (orphans.length > 0) await AsyncStorage.multiRemove(orphans);
};
