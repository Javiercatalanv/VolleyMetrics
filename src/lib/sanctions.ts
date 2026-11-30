import { canScore, currentScore } from '@/lib/live';
import type {
  LiveMatch,
  LivePoint,
  LiveSanction,
  RallyLog,
  SanctionKind,
  SanctionedMember,
} from '@/types';

/**
 * Cards under the FIVB Official Volleyball Rules 2025-2028: delays (Rule 16)
 * and misconduct (Rule 21), with the scales of Diagram 9.
 */

/** The cards that cost a point: a point and service to the opponent (16.2.3, 21.3.1). */
export const givesPoint = (kind: SanctionKind) => kind === 'penalty' || kind === 'delayPenalty';

export const isDelay = (kind: SanctionKind) => kind === 'delayWarning' || kind === 'delayPenalty';

/** The cards that send a team member off: for the set, or for the match. */
export const sendsOff = (kind: SanctionKind) => kind === 'expulsion' || kind === 'disqualification';

export const sanctionsOf = (live: RallyLog, team: 'us' | 'them') =>
  (live.sanctions ?? []).filter((s) => s.team === team);

/**
 * A team's first delay in the match is a warning; every later one, of any
 * kind and by any member, a penalty (16.2.2, 16.2.3). The rule decides, so
 * the app does too.
 */
export const nextDelay = (live: LiveMatch, team: 'us' | 'them'): SanctionKind =>
  sanctionsOf(live, team).some((s) => isDelay(s.kind)) ? 'delayPenalty' : 'delayWarning';

/**
 * The yellow card for misconduct marks the team as a whole reaching the
 * sanctioning level (21.1), so it is shown to one team only once a match
 * (casebook 6.7): the next minor misconduct is already a penalty.
 */
export const warningShown = (live: LiveMatch, team: 'us' | 'them') =>
  sanctionsOf(live, team).some((s) => s.kind === 'warning');

/** Someone the referee can sanction: a player (ours by id, theirs by number), the coach, or staff. */
export interface Offender {
  member: SanctionedMember;
  playerId?: string;
  number?: string;
}

/**
 * What one team member has already been shown for misconduct this match —
 * sanctions are individual and grow with each offence (21.4).
 */
export const recordOf = (live: LiveMatch, team: 'us' | 'them', who: Offender): LiveSanction[] =>
  sanctionsOf(live, team).filter(
    (s) =>
      !isDelay(s.kind) &&
      s.member === who.member &&
      (who.member !== 'player' ||
        (team === 'us' ? s.playerId === who.playerId : !!who.number && s.number === who.number)),
  );

/**
 * Our players who may not play right now: expelled from this set, or
 * disqualified from the match (21.3.2, 21.3.3).
 */
export const sanctionedOff = (live: RallyLog, setIndex = live.closedSets) =>
  new Set(
    sanctionsOf(live, 'us')
      .filter(
        (s) =>
          s.member === 'player' &&
          !!s.playerId &&
          (s.kind === 'disqualification' || (s.kind === 'expulsion' && s.setIndex === setIndex)),
      )
      .map((s) => s.playerId!),
  );

/**
 * The match with a card added in the current set. A penalty also gives the
 * opponent its point — and with it the serve, since for the rotation it is a
 * rally they won. Only while the set is being played: a card shown after its
 * last point counts in the next set (21.5), so that set has to be closed first.
 */
export const withSanction = (
  live: LiveMatch,
  input: Pick<LiveSanction, 'team' | 'kind' | 'member' | 'playerId' | 'number'>,
  newId: () => string,
): { live: LiveMatch; id: string } | null => {
  if (!canScore(live)) return null;
  const setIndex = live.closedSets;
  const inSet = live.points.filter((p) => p.setIndex === setIndex);
  const card: LiveSanction = {
    ...input,
    id: newId(),
    setIndex,
    afterPointId: inSet[inSet.length - 1]?.id ?? null,
    afterCount: inSet.length,
    score: currentScore(live),
  };
  let points = live.points;
  if (givesPoint(input.kind)) {
    // Our penalty is their point, from a sanction; theirs is ours, an opponent error.
    const point: LivePoint =
      input.team === 'us'
        ? { id: newId(), team: 'them', setIndex, at: new Date().toISOString(), cause: 'sanction' }
        : { id: newId(), team: 'us', setIndex, at: new Date().toISOString(), kind: 'opponentError' };
    card.pointId = point.id;
    points = [...points, point];
  }
  return { live: { ...live, points, sanctions: [...(live.sanctions ?? []), card] }, id: card.id };
};

/** The match with a card taken back, and the point it gave. */
export const withoutSanction = (live: LiveMatch, id: string): LiveMatch => {
  const card = live.sanctions?.find((s) => s.id === id);
  if (!card) return live;
  return {
    ...live,
    sanctions: (live.sanctions ?? []).filter((s) => s.id !== id),
    points: live.points.filter((p) => p.id !== card.pointId),
  };
};
