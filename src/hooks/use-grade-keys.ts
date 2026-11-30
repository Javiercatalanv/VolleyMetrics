import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { gradeByKey, receiverByNumber, type GradeCommand } from '@/lib/grade-keys';
import { useLiveStore } from '@/store/useLiveStore';
import type { Player } from '@/types';

/** Digits typed closer together than this make one jersey number. */
const NUMBER_PAUSE_MS = 800;

/**
 * Keyboard grading on the live screen, on a laptop or in a browser (see
 * `grade-keys.ts`). Reads the match at the moment of the key press, so it
 * subscribes once. Keys typed into a text field are left alone.
 */
export function useGradeKeys(players: Player[]) {
  const roster = useRef(players);
  useEffect(() => {
    roster.current = players;
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    let digits = '';
    let typedAt = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      // Option is allowed: on many layouts it's how # is typed.
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const { live, gradeReception, gradeServe } = useLiveStore.getState();
      if (!live) return;

      let command: GradeCommand | null;
      if (/^[0-9]$/.test(event.key)) {
        const now = Date.now();
        digits = now - typedAt < NUMBER_PAUSE_MS ? (digits + event.key).slice(-2) : event.key;
        typedAt = now;
        command =
          receiverByNumber(live, Number(digits), roster.current) ??
          (digits.length > 1 ? receiverByNumber(live, Number(event.key), roster.current) : null);
      } else {
        command = gradeByKey(live, event.key);
      }
      if (!command) return;
      event.preventDefault();
      if (command.type === 'reception') gradeReception(command.pointId, command.reception);
      else gradeServe(command.pointId, command.evaluation);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
