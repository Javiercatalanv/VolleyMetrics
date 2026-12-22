import { useEffect, useRef } from 'react';

import { commandForKey, commandForNumber, numberTarget, type LiveCommand } from '@/lib/live-keys';
import type { LiveMatch, LivePoint, Player } from '@/types';

/** Digits typed closer together than this make one jersey number. */
const NUMBER_PAUSE_MS = 800;

/**
 * The desktop scoring screen's keyboard (see `live-keys.ts`). Only while
 * `enabled` — not under a dialog — and never for keys typed into a field.
 */
export function useLiveKeys(input: {
  enabled: boolean;
  live: LiveMatch | null;
  /** The rally being described. */
  point: LivePoint | undefined;
  players: Player[];
  run: (command: LiveCommand) => void;
}) {
  // Read through a ref, so the listener is added once and always sees the latest rally.
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });

  const { enabled } = input;
  useEffect(() => {
    if (!enabled) return;
    let digits = '';
    let typedAt = 0;
    // Both digits of a number name the same person, though the first already named someone.
    let target: 'point' | 'receiver' | null = null;
    let pointId: string | undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      // Option is allowed: on many layouts it's how # is typed.
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const element = event.target as HTMLElement | null;
      if (element && (element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName))) return;
      const { live, point, players, run } = latest.current;
      if (!live) return;

      let command: LiveCommand | null = null;
      if (/^[0-9]$/.test(event.key)) {
        if (!point) return;
        const now = Date.now();
        if (now - typedAt < NUMBER_PAUSE_MS && pointId === point.id) digits = (digits + event.key).slice(-2);
        else {
          digits = event.key;
          target = numberTarget(live, point);
          pointId = point.id;
        }
        typedAt = now;
        if (target) command = commandForNumber(live, point, target, Number(digits), players);
      } else {
        // Holding an arrow down must not run up the score.
        if (event.repeat) return;
        command = commandForKey(live, point, event.key);
      }
      if (!command) return;
      event.preventDefault();
      run(command);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
