import type { Evaluation } from '@/types';

/**
 * The rules that fill in one touch from another, so the scorer records each
 * thing once. Kept as data, never in the screens, so a team can tune them —
 * every function that infers takes the rules it should use.
 */
export interface InferenceRules {
  /**
   * The serve's grade, read from the reception of it. A perfect or good
   * reception means the serve was easy (−); a negative one, that it worked
   * (+); a reception error, an ace (#).
   */
  serveFromReception: Record<Evaluation, Evaluation>;
}

export const DEFAULT_RULES: InferenceRules = {
  serveFromReception: {
    '#': '-',
    '+': '-',
    '!': '!',
    '-': '+',
    '/': '/',
    '=': '#',
  },
};
