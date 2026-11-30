import { useEffect, useState } from 'react';

import { loadRallyLog } from '@/store/rally-logs';
import type { RallyLog } from '@/types';

/**
 * A finished match's rally log, read from its own storage key: undefined while
 * it loads, null if the match has none (entered by hand, or saved before logs
 * were kept).
 */
export function useRallyLog(matchId: string | undefined): RallyLog | null | undefined {
  const [loaded, setLoaded] = useState<{ matchId: string; log: RallyLog | null }>();
  useEffect(() => {
    if (!matchId) return;
    let current = true;
    loadRallyLog(matchId)
      .catch(() => null)
      .then((log) => {
        if (current) setLoaded({ matchId, log });
      });
    return () => {
      current = false;
    };
  }, [matchId]);
  return loaded && loaded.matchId === matchId ? loaded.log : undefined;
}
