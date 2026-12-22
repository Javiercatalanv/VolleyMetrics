import { useKeepAwake } from 'expo-keep-awake';
import { useIsFocused, useRouter } from 'expo-router';
import {
  ArrowLeftRight,
  Check,
  Pencil,
  RectangleVertical,
  RotateCw,
  Timer,
  Undo2,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SanctionCards } from '@/components/sanction-cards';
import { useLiveKeys } from '@/hooks/use-live-keys';
import { useLiveMatch } from '@/hooks/use-live-match';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import {
  TIMEOUTS_PER_SET,
  canScore,
  closedSetScores,
  currentScore,
  currentSetIndex,
  currentSetIsComplete,
  isMatchComplete,
  targetFor,
  timeoutsUsed,
  toMatch,
} from '@/lib/live';
import {
  CAUSE_KEYS,
  KIND_KEYS,
  courtInRally,
  gradable,
  isPenaltyPoint,
  servedRally,
  withCause,
  withKind,
  withPlayer,
  type LiveCommand,
} from '@/lib/live-keys';
import { CODE_SLUG, RECEPTION_CODES, SERVE_CODES } from '@/lib/reception';
import { BACK_ROW, FRONT_ROW, lineupNow, onCourt, rotationNow, serveCredits, setPoints } from '@/lib/rotation';
import { sanctionedOff, sanctionsOf, sendsOff } from '@/lib/sanctions';
import { OUR_ERRORS, THEIR_PLAY, causeNamesPlayer, performanceScore, points as pointsOf } from '@/lib/stats';
import { MAX_SUBSTITUTIONS, regularCount } from '@/lib/substitutions';
import { useLiveStore } from '@/store/useLiveStore';
import { useTeamStore } from '@/store/useTeamStore';
import type { LiveMatch, LivePoint, LossCause, Player, PointKind, ReceptionEvaluation, ServeEvaluation } from '@/types';

import { DButton, Kbd, Meter, Num, Segmented, T, Title } from './ui';

const KINDS = Object.keys(KIND_KEYS) as PointKind[];
/** Without the sanction's: that point is noted with the card. */
const CAUSES = Object.keys(CAUSE_KEYS) as (keyof typeof CAUSE_KEYS)[];
const isListed = (cause: LossCause): cause is keyof typeof CAUSE_KEYS => cause in CAUSE_KEYS;

/** Everything after the first name: "Rojas", "Pérez Soto". One-word names stay whole. */
const shortName = (player: Player) => player.name.trim().split(/\s+/).slice(1).join(' ') || player.name;

/** The set's score after each of its rallies. */
const runningScore = (rallies: LivePoint[]) => {
  const scores: string[] = [];
  let us = 0;
  for (const point of rallies) {
    if (point.team === 'us') us += 1;
    scores.push(`${us}–${scores.length + 1 - us}`);
  }
  return scores;
};

/**
 * Scoring at a desk: the court, the scoreboard with what the rally was, and the
 * rallies so far, all at once and all from the keyboard. Any rally of the set
 * can be picked from the list and described again.
 */
export function DesktopLive({ live }: { live: LiveMatch }) {
  // A scoreboard that sleeps mid-rally is useless. A browser may refuse to keep the
  // screen on, and then there is nothing to let go of on the way out.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });

  const colors = useColors();
  const { t } = useTranslation();
  const focused = useIsFocused();
  const players = useTeamStore((s) => s.players);
  const activeCategoryId = useTeamStore((s) => s.activeCategoryId);

  const addPoint = useLiveStore((s) => s.addPoint);
  const removeLastFor = useLiveStore((s) => s.removeLastFor);
  const removeSanction = useLiveStore((s) => s.removeSanction);
  const classifyPoint = useLiveStore((s) => s.classifyPoint);
  const gradeReception = useLiveStore((s) => s.gradeReception);
  const gradeServe = useLiveStore((s) => s.gradeServe);

  // A match started before categories existed belongs to whichever one is open.
  const categoryId = live.categoryId ?? activeCategoryId;
  const roster = useMemo(
    () => players.filter((p) => p.active && p.categoryIds.includes(categoryId)),
    [players, categoryId],
  );
  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const setIndex = currentSetIndex(live);
  const rallies = setPoints(live, setIndex);
  const last = rallies[rallies.length - 1];

  // An earlier rally picked from the list; it lets go as soon as another is played.
  const [picked, setPicked] = useState<{ id: string; atPoints: number }>();
  const point =
    (picked?.atPoints === live.points.length && rallies.find((p) => p.id === picked.id)) || last;

  const run = (command: LiveCommand) => {
    if (command.type === 'point') addPoint(command.team);
    else if (command.type === 'undo') {
      if (!last) return;
      // A penalty's point goes with its card.
      const card = (live.sanctions ?? []).find((s) => s.pointId === last.id);
      if (card) removeSanction(card.id);
      else removeLastFor(last.team);
    } else if (command.type === 'classify') classifyPoint(command.pointId, command.details);
    else if (command.type === 'reception')
      gradeReception(command.pointId, { evaluation: command.evaluation, playerId: command.playerId });
    else gradeServe(command.pointId, command.evaluation);
  };
  useLiveKeys({ enabled: focused, live, point, players: roster, run });

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <Header live={live} />
      <View style={styles.panes}>
        <ScrollView
          style={[styles.court, { backgroundColor: colors.surface, borderColor: colors.border }]}
          contentContainerStyle={styles.courtBody}>
          <Rotation live={live} roster={roster} playerById={playerById} />
        </ScrollView>

        <View style={styles.center}>
          <Board live={live} playerById={playerById} onPoint={addPoint} />
          <Actions live={live} canUndo={!!last} onUndo={() => run({ type: 'undo' })} />
          <ScrollView contentContainerStyle={styles.describe}>
            <Notices live={live} playerById={playerById} />
            {point ? (
              <DescribeRally
                live={live}
                point={point}
                isLast={point === last}
                roster={roster}
                playerById={playerById}
                run={run}
                onBackToLast={() => setPicked(undefined)}
              />
            ) : (
              <View>
                <Title size={22}>{t('desktop.live.noPoints')}</Title>
                <T color="textSecondary">{t('desktop.live.noPointsBody')}</T>
              </View>
            )}
          </ScrollView>
          <View style={[styles.keys, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <KeyHint keys={['←', '→']} label={t('desktop.live.keyPoint')} />
            <KeyHint keys={['R']} label={t('desktop.live.keyHow')} />
            <KeyHint keys={['7']} label={t('desktop.live.keyWho')} />
            <KeyHint keys={['#', '+', '!', '-', '/']} label={t('desktop.live.keyGrade')} />
          </View>
        </View>

        <View style={[styles.log, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Title style={styles.logTitle}>{t('desktop.live.rallies', { n: setIndex + 1 })}</Title>
          <RallyList
            live={live}
            rallies={rallies}
            pickedId={point?.id}
            playerById={playerById}
            onPick={(id) => setPicked({ id, atPoints: live.points.length })}
          />
          <Tally live={live} playerById={playerById} />
        </View>
      </View>
    </View>
  );
}

function Header({ live }: { live: LiveMatch }) {
  const colors = useColors();
  const { t } = useTranslation();
  const { finish, confirmDiscard } = useLiveMatch();
  const setIndex = currentSetIndex(live);
  const score = currentScore(live);
  return (
    <View style={[styles.header, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.shrink}>
        <T size={22} weight="display" accessibilityRole="header" numberOfLines={1}>
          {t('common.vs')} {live.opponent}
        </T>
        <T size={12} color="textMuted" numberOfLines={1}>
          {[t(`matches.venue.${live.venue}`), live.competition, t(live.bestOf === 5 ? 'live.bestOf5' : 'live.bestOf3')]
            .filter(Boolean)
            .join(' · ')}
        </T>
      </View>
      <View style={styles.sets}>
        {closedSetScores(live).map((set, index) => {
          const won = set.us > set.them;
          return (
            <View key={index} style={[styles.set, { backgroundColor: won ? colors.winSoft : colors.lossSoft }]}>
              <T size={12} weight="semibold" color={won ? 'win' : 'loss'}>
                {t('live.setN', { n: index + 1 })}
              </T>
              <T size={18} weight="display" color={won ? 'win' : 'loss'}>
                {set.us}–{set.them}
              </T>
            </View>
          );
        })}
        {isMatchComplete(live) ? null : (
          <View style={[styles.set, { backgroundColor: colors.selected }]}>
            <T size={12} weight="semibold" color="primaryTint">
              {t('desktop.live.setTo', { n: setIndex + 1, target: targetFor(setIndex, live.bestOf) })}
            </T>
            <T size={18} weight="display" color="primaryTint">
              {score.us}–{score.them}
            </T>
          </View>
        )}
        {/* Each team's cards so far, as the referee showed them. */}
        {(['us', 'them'] as const).map((side) => {
          const cards = sanctionsOf(live, side);
          return cards.length > 0 ? (
            <View
              key={side}
              accessible
              accessibilityLabel={`${side === 'us' ? t('matches.us') : live.opponent}: ${cards
                .map((c) => t(`sanctions.kind.${c.kind}`))
                .join(', ')}`}
              style={styles.cards}>
              <T size={12} color="textMuted">
                {side === 'us' ? t('matches.us') : t('matches.them')}
              </T>
              {cards.map((c) => (
                <SanctionCards key={c.id} kind={c.kind} size={14} />
              ))}
            </View>
          ) : null;
        })}
      </View>
      <DButton label={t('desktop.live.discard')} danger onPress={confirmDiscard} />
      <DButton label={t('desktop.live.finish')} icon={Check} onPress={finish} />
    </View>
  );
}

/** Both teams where they stand right now, the net between them, and our bench. */
function Rotation({
  live,
  roster,
  playerById,
}: {
  live: LiveMatch;
  roster: Player[];
  playerById: Map<string, Player>;
}) {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const now = rotationNow(live);
  const setIndex = currentSetIndex(live);
  const over = isMatchComplete(live);

  if (!now) {
    return (
      <>
        <Title>{t('rotation.short')}</Title>
        <T color="textSecondary">{t('rotation.promptBody')}</T>
        <DButton
          label={t('rotation.setup')}
          icon={RotateCw}
          variant="primary"
          disabled={over}
          onPress={() => router.push('/match/rotation-setup')}
        />
      </>
    );
  }

  const court = onCourt(now);
  const liberoId = now.libero?.playerId;
  const bench = roster.filter((p) => !court.includes(p.id) && !now.us.includes(p.id) && p.positions[0] !== 'libero');
  const base = live.rotations?.find((r) => r.setIndex === setIndex);
  const libero = base?.libero ? playerById.get(base.libero) : undefined;
  const liberoFor = (now.liberoFor ?? []).flatMap((id) => playerById.get(id)?.number ?? []);
  const theirsKnown = now.them.some((n) => n !== null);

  const cell = (
    position: number,
    number: ReactNode,
    name: string | undefined,
    tone: 'plain' | 'serving' | 'libero',
  ) => (
    <View
      key={position}
      accessible
      accessibilityLabel={`${t('rotation.position', { n: position })}: ${number ?? t('rotation.empty')} ${name ?? ''}`}
      style={[
        styles.cell,
        {
          backgroundColor:
            tone === 'serving' ? colors.primary : tone === 'libero' ? colors.selected : colors.surfaceAlt,
        },
      ]}>
      <T size={11} tint={tone === 'serving' ? colors.onBoardMuted : colors.textSecondary} style={styles.position}>
        {position}
      </T>
      <T size={34} weight="display" tint={tone === 'serving' ? colors.onPrimary : number ? colors.text : colors.textMuted}>
        {number ?? '—'}
      </T>
      {name ? (
        <T size={12} tint={tone === 'serving' ? colors.onBoardMuted : colors.textSecondary} numberOfLines={1}>
          {name}
        </T>
      ) : null}
    </View>
  );
  const ours = (position: number) => {
    const id = court[position - 1];
    const player = id ? playerById.get(id) : undefined;
    const serving = now.serving === 'us' && position === 1;
    return cell(
      position,
      player?.number,
      player ? `${shortName(player)}${id === liberoId ? ' (L)' : ''}` : undefined,
      serving ? 'serving' : id === liberoId ? 'libero' : 'plain',
    );
  };
  const theirs = (position: number) => {
    const serving = now.serving === 'them' && position === 1;
    return cell(
      position,
      now.them[position - 1] ?? undefined,
      serving ? t('desktop.live.servesNow') : undefined,
      serving ? 'serving' : 'plain',
    );
  };

  return (
    <>
      <View style={styles.titleRow}>
        <Title>{t('rotation.short')}</Title>
        <DButton
          label={t('rotation.change')}
          icon={Pencil}
          small
          disabled={over}
          onPress={() => router.push('/match/rotation-setup')}
        />
      </View>
      {theirsKnown ? (
        <>
          <T size={12} color="textMuted" numberOfLines={1}>
            {live.opponent}
          </T>
          {/* Seen from our side of the net: their back row is the far one, left and right swapped. */}
          <View style={styles.half}>
            <View style={styles.courtRow}>{[...BACK_ROW].reverse().map(theirs)}</View>
            <View style={styles.courtRow}>{[...FRONT_ROW].reverse().map(theirs)}</View>
          </View>
        </>
      ) : null}
      <View style={styles.net}>
        <View style={[styles.netLine, { backgroundColor: colors.text }]} />
        <T size={11} weight="semibold" color="textSecondary">
          {t('rotation.net')}
        </T>
        <View style={[styles.netLine, { backgroundColor: colors.text }]} />
      </View>
      <View style={styles.half}>
        <View style={styles.courtRow}>{FRONT_ROW.map(ours)}</View>
        <View style={styles.courtRow}>{BACK_ROW.map(ours)}</View>
      </View>
      {libero && liberoFor.length > 0 ? (
        <T size={12} color="textMuted">
          {t('desktop.live.libero', { number: libero.number, players: liberoFor.join(', ') })}
        </T>
      ) : null}
      <View style={styles.grow} />
      <View style={styles.titleRow}>
        <T weight="semibold">{t('desktop.live.bench')}</T>
        <T size={12} color="textMuted">
          {t('desktop.live.subs', { used: regularCount(live, setIndex), max: MAX_SUBSTITUTIONS })}
        </T>
      </View>
      <View style={styles.bench}>
        {bench.length === 0 ? <T color="textMuted">{t('subs.noBench')}</T> : null}
        {bench.map((p) => (
          <View key={p.id} accessible accessibilityLabel={`${p.number} ${p.name}`} {...{ title: p.name }}>
            <Num>{p.number}</Num>
          </View>
        ))}
      </View>
    </>
  );
}

/** The two halves of the scoreboard; each one is the button that scores for its team. */
function Board({
  live,
  playerById,
  onPoint,
}: {
  live: LiveMatch;
  playerById: Map<string, Player>;
  onPoint: (team: 'us' | 'them') => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const score = currentScore(live);
  const open = canScore(live);
  const now = rotationNow(live);

  const serveLine = (team: 'us' | 'them') => {
    if (!now) return ' ';
    if (now.serving !== team) return t('desktop.live.receives');
    const who = team === 'us' ? (now.us[0] ? playerById.get(now.us[0]) : undefined) : undefined;
    const number = team === 'them' ? now.them[0] : undefined;
    if (who) return t('desktop.live.serves', { who: `${who.number} ${shortName(who)}` });
    return number ? t('desktop.live.serves', { who: number }) : t('desktop.live.servesNow');
  };

  return (
    <View style={styles.board}>
      {(['us', 'them'] as const).map((team) => {
        const name = team === 'us' ? t('matches.us') : live.opponent;
        return (
          <Pressable
            key={team}
            accessibilityRole="button"
            accessibilityLabel={`${t('live.pointFor', { team: name })}. ${score[team]}`}
            accessibilityState={{ disabled: !open }}
            disabled={!open}
            onPress={() => onPoint(team)}
            style={({ hovered, pressed }) => [
              styles.side,
              { backgroundColor: team === 'us' ? colors.primary : colors.boardThem },
              open && hovered && styles.hovered,
              open && pressed && styles.pressed,
            ]}>
            <View style={styles.sideText}>
              <View>
                <T size={20} weight="semibold" tint={colors.onBoard} numberOfLines={2}>
                  {name}
                </T>
                <T size={14} tint={colors.onBoardMuted} numberOfLines={1}>
                  {serveLine(team)}
                </T>
              </View>
              {open ? (
                <View style={styles.addPoint}>
                  <View style={[styles.arrow, { borderColor: colors.onBoardMuted }]}>
                    <T weight="semibold" tint={colors.onBoard}>
                      {team === 'us' ? '←' : '→'}
                    </T>
                  </View>
                  <T weight="semibold" tint={colors.onBoardMuted}>
                    {t('desktop.live.addPoint')}
                  </T>
                </View>
              ) : null}
            </View>
            <T size={160} weight="display" tint={colors.onBoard} style={styles.score}>
              {score[team]}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function Actions({ live, canUndo, onUndo }: { live: LiveMatch; canUndo: boolean; onUndo: () => void }) {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const { timeout } = useLiveMatch();
  const open = canScore(live);
  const setIndex = currentSetIndex(live);
  return (
    <View style={[styles.actions, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <DButton label={t('common.undo')} icon={Undo2} kbd="⌫" disabled={!canUndo} onPress={onUndo} style={styles.action} />
      <View style={styles.grow} />
      {(['us', 'them'] as const).map((team) => {
        const used = timeoutsUsed(live, team, setIndex);
        return (
          <DButton
            key={team}
            label={t(team === 'us' ? 'desktop.live.timeoutUs' : 'desktop.live.timeoutThem', {
              used,
              max: TIMEOUTS_PER_SET,
            })}
            icon={Timer}
            disabled={!open || used >= TIMEOUTS_PER_SET}
            onPress={() => timeout(team)}
            style={styles.action}
          />
        );
      })}
      <DButton
        label={t('desktop.live.sub')}
        icon={ArrowLeftRight}
        disabled={!open}
        onPress={() => router.push('/match/substitution')}
        style={styles.action}
      />
      <DButton
        label={t('desktop.live.card')}
        icon={RectangleVertical}
        onPress={() => router.push('/match/sanction')}
        style={styles.action}
      />
    </View>
  );
}

/** What can't wait: a player sent off, a set or a match that is over. */
function Notices({ live, playerById }: { live: LiveMatch; playerById: Map<string, Player> }) {
  const router = useRouter();
  const { t } = useTranslation();
  const closeSet = useLiveStore((s) => s.closeSet);
  const { finish } = useLiveMatch();
  const score = currentScore(live);
  const n = currentSetIndex(live) + 1;
  const scoreline = `${score.us}–${score.them}`;

  // Sent off but still on court: the substitution can't wait (21.3.2.1, 21.3.3.1).
  const sentOff = sanctionedOff(live);
  const mustLeave = (lineupNow(live) ?? []).flatMap((id) =>
    id && sentOff.has(id) ? (playerById.get(id) ?? []) : [],
  );

  return (
    <>
      {isMatchComplete(live) ? (
        <Notice text={t('live.matchOver')}>
          <DButton label={t('desktop.live.finish')} icon={Check} variant="primary" onPress={finish} />
        </Notice>
      ) : currentSetIsComplete(live) ? (
        <Notice text={t(score.us > score.them ? 'live.setWon' : 'live.setLost', { n })}>
          <DButton
            label={t('live.closeSet', { n, score: scoreline })}
            icon={Check}
            variant="primary"
            onPress={closeSet}
          />
        </Notice>
      ) : null}
      {mustLeave.map((player) => {
        const card = [...sanctionsOf(live, 'us')].reverse().find((c) => c.playerId === player.id && sendsOff(c.kind));
        return (
          <Notice
            key={player.id}
            text={t('sanctions.mustLeave', {
              number: player.number,
              name: player.name,
              kind: card ? t(`sanctions.kind.${card.kind}`) : '',
            })}>
            <DButton
              label={t('sanctions.doSubstitution')}
              icon={ArrowLeftRight}
              variant="primary"
              onPress={() =>
                router.push({ pathname: '/match/substitution', params: { out: player.id, reason: 'sanction' } })
              }
            />
          </Notice>
        );
      })}
    </>
  );
}

function Notice({ text, children }: { text: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: colors.selected }]}>
      <T size={14} weight="semibold" style={styles.flex}>
        {text}
      </T>
      {children}
    </View>
  );
}

/** Everything a rally can say, on screen at once: how, who, and how it was served or received. */
function DescribeRally({
  live,
  point,
  isLast,
  roster,
  playerById,
  run,
  onBackToLast,
}: {
  live: LiveMatch;
  point: LivePoint;
  isLast: boolean;
  roster: Player[];
  playerById: Map<string, Player>;
  run: (command: LiveCommand) => void;
  onBackToLast: () => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const rallies = setPoints(live, point.setIndex);
  const score = runningScore(rallies)[rallies.findIndex((p) => p.id === point.id)];
  const penalty = isPenaltyPoint(live, point);
  const side = gradable(live, point);

  // Who can be named: those on court in that rally, once the positions say who they
  // are; the whole roster otherwise. Whoever is already named stays listed.
  const named = [point.playerId, point.reception?.playerId];
  const court = courtInRally(live, point) ?? roster.map((p) => p.id);
  const choices = [...new Set([...court, ...named])]
    .flatMap((id) => (id ? (playerById.get(id) ?? []) : []))
    .sort((a, b) => a.number - b.number);

  const classify = (details: Pick<LivePoint, 'kind' | 'cause' | 'playerId'> | null) => {
    if (details) run({ type: 'classify', pointId: point.id, details });
  };
  const cause = (causes: LossCause[]) => (
    <Options>
      {causes.filter(isListed).map((c) => (
        <Option
          key={c}
          label={t(`cause.${c}`)}
          hint={t(`cause.help.${c}`)}
          kbd={CAUSE_KEYS[c]}
          on={point.cause === c}
          onPress={() => classify(withCause(live, point, c))}
        />
      ))}
    </Options>
  );
  const who = (
    <PlayerOptions
      players={choices}
      selectedId={point.playerId}
      onPick={(id) => classify(withPlayer(point, id))}
    />
  );

  const servedByUs = servedRally(live, point) === 'us';
  const graded =
    point.kind === 'ace' && servedByUs
      ? t('serve.ace')
      : point.cause === 'serveError'
        ? t('serve.error')
        : undefined;

  return (
    <>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Title size={22}>
            {t(point.team === 'us' ? 'desktop.live.ourPoint' : 'desktop.live.theirPoint', { score })}
          </Title>
          <T color="textSecondary">{penalty ? t('cause.sanction') : describe(t, point, playerById)}</T>
        </View>
        {isLast ? null : <DButton label={t('desktop.live.backToLast')} small onPress={onBackToLast} />}
      </View>

      {penalty ? null : (
        <>
          {point.team === 'us' ? (
            <>
              <Row label={t('desktop.live.how')}>
                <Options>
                  {KINDS.map((kind) => (
                    <Option
                      key={kind}
                      label={t(`live.kind.${kind}`)}
                      kbd={KIND_KEYS[kind]}
                      on={point.kind === kind}
                      onPress={() => classify(withKind(live, point, kind))}
                    />
                  ))}
                </Options>
              </Row>
              {point.kind === 'opponentError' ? null : (
                <Row label={t('live.whoScored')}>
                  {choices.length > 0 ? who : <T color="textMuted">{t('live.needRoster')}</T>}
                </Row>
              )}
            </>
          ) : (
            <>
              <Row label={t('live.group.theirPlay')}>{cause(CAUSES.filter((c) => THEIR_PLAY.includes(c)))}</Row>
              <Row label={t('live.group.ourErrors')}>{cause(CAUSES.filter((c) => OUR_ERRORS.includes(c)))}</Row>
              {point.cause && causeNamesPlayer(point.cause) ? (
                <Row label={t('desktop.live.whoErred')}>{who}</Row>
              ) : null}
            </>
          )}

          {side || graded ? (
            <View style={[styles.grade, { borderColor: colors.border }]}>
              <Row label={t(side === 'reception' ? 'desktop.live.ourReception' : 'desktop.live.ourServe')}>
                {graded ? (
                  <T color="textSecondary" style={styles.graded}>
                    {graded}
                  </T>
                ) : (
                  <Options>
                    {(side === 'reception' ? RECEPTION_CODES : SERVE_CODES).map((code) => {
                      const slug = CODE_SLUG[code];
                      const on = side === 'reception' ? point.reception?.evaluation === code : point.serve === code;
                      return (
                        <Option
                          key={code}
                          label={side === 'reception' || slug === 'perfect' ? t(`reception.grade.${slug}`) : t(`serve.grade.${slug}`)}
                          hint={side === 'reception' || slug === 'perfect' ? t(`reception.gradeHelp.${slug}`) : t(`serve.gradeHelp.${slug}`)}
                          kbd={code}
                          on={on}
                          onPress={() =>
                            run(
                              side === 'reception'
                                ? {
                                    type: 'reception',
                                    pointId: point.id,
                                    evaluation: on ? undefined : (code as ReceptionEvaluation),
                                    playerId: point.reception?.playerId,
                                  }
                                : {
                                    type: 'serve',
                                    pointId: point.id,
                                    evaluation: on ? undefined : (code as ServeEvaluation),
                                  },
                            )
                          }
                        />
                      );
                    })}
                  </Options>
                )}
              </Row>
              {side === 'reception' ? (
                <Row label={t('desktop.live.whoReceived')}>
                  <PlayerOptions
                    compact
                    players={choices}
                    selectedId={point.reception?.playerId}
                    onPick={(id) =>
                      run({
                        type: 'reception',
                        pointId: point.id,
                        evaluation: point.reception?.evaluation,
                        playerId: point.reception?.playerId === id ? undefined : id,
                      })
                    }
                  />
                </Row>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

/** "Usa · 9 Soto", or that nobody has said yet. */
const describe = (
  t: ReturnType<typeof useTranslation>['t'],
  point: LivePoint,
  playerById: Map<string, Player>,
) => {
  const how =
    point.team === 'us'
      ? point.kind && t(`live.kind.${point.kind}`)
      : point.cause && t(`cause.${point.cause}`);
  const player = point.playerId ? playerById.get(point.playerId) : undefined;
  return [how ?? t('desktop.live.unexplained'), player && `${player.number} ${shortName(player)}`]
    .filter(Boolean)
    .join(' · ');
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <T weight="semibold" color="textSecondary" style={styles.rowLabel}>
        {label}
      </T>
      <View style={styles.flex}>{children}</View>
    </View>
  );
}

function Options({ children }: { children: ReactNode }) {
  return <View style={styles.options}>{children}</View>;
}

function Option({
  label,
  hint,
  kbd,
  on,
  onPress,
}: {
  label: string;
  hint?: string;
  kbd: string;
  on: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      {...(hint ? { title: hint } : {})}
      style={({ hovered }) => [
        styles.option,
        on
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { backgroundColor: hovered ? colors.surfaceAlt : colors.surface, borderColor: colors.borderStrong },
      ]}>
      <T size={14} weight="semibold" tint={on ? colors.onPrimary : colors.text}>
        {label}
      </T>
      {on ? (
        <View style={styles.keyOn}>
          <T size={11} weight="semibold" tint={colors.onPrimary}>
            {kbd}
          </T>
        </View>
      ) : (
        <Kbd>{kbd}</Kbd>
      )}
    </Pressable>
  );
}

function PlayerOptions({
  players,
  selectedId,
  compact,
  onPick,
}: {
  players: Player[];
  selectedId?: string;
  /** Numbers alone, for the second question about the same people. */
  compact?: boolean;
  onPick: (playerId: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.options}>
      {players.map((player) => {
        const on = player.id === selectedId;
        return (
          <Pressable
            key={player.id}
            accessibilityRole="button"
            accessibilityLabel={`${player.number} ${player.name}`}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(player.id)}
            {...(compact ? { title: player.name } : {})}
            style={({ hovered }) => [
              compact ? styles.playerCompact : styles.player,
              on
                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                : { backgroundColor: hovered ? colors.surfaceAlt : colors.surface, borderColor: colors.borderStrong },
            ]}>
            <T size={compact ? 20 : 24} weight="display" tint={on ? colors.onPrimary : colors.text}>
              {player.number}
            </T>
            {compact ? null : (
              <T size={14} weight="semibold" tint={on ? colors.onPrimary : colors.text} numberOfLines={1} style={styles.shrink}>
                {shortName(player)}
              </T>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** The set so far, newest first. A click on a rally describes it again. */
function RallyList({
  live,
  rallies,
  pickedId,
  playerById,
  onPick,
}: {
  live: LiveMatch;
  rallies: LivePoint[];
  pickedId?: string;
  playerById: Map<string, Player>;
  onPick: (id: string) => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const servers = serveCredits(live);
  const scores = runningScore(rallies);
  const rows = rallies.map((point, index) => {
    const server = servers.get(point.id);
    const number = server ? playerById.get(server)?.number : undefined;
    const by = servedRally(live, point);
    return {
      point,
      score: scores[index],
      server: number !== undefined ? `#${number}` : by === 'them' ? t('desktop.live.opponent') : undefined,
    };
  });
  return (
    <ScrollView style={[styles.rallies, { borderColor: colors.border }]}>
      {rows.reverse().map(({ point, score, server }) => (
        <Pressable
          key={point.id}
          accessibilityRole="button"
          accessibilityState={{ selected: point.id === pickedId }}
          onPress={() => onPick(point.id)}
          style={({ hovered }) => [
            styles.rally,
            { borderColor: colors.border },
            point.id === pickedId
              ? { backgroundColor: colors.selected }
              : hovered && { backgroundColor: colors.surfaceAlt },
          ]}>
          <T size={16} weight="display" color={point.team === 'us' ? 'primaryTint' : 'textSecondary'} style={styles.rallyScore}>
            {score}
          </T>
          <T numberOfLines={1} color={point.kind || point.cause ? 'text' : 'textMuted'} style={styles.flex}>
            {describe(t, point, playerById)}
          </T>
          {server ? (
            <T size={12} color="textMuted">
              {t('desktop.live.server', { who: server })}
            </T>
          ) : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Who has the points, or the performance score, in the match so far. */
function Tally({ live, playerById }: { live: LiveMatch; playerById: Map<string, Player> }) {
  const colors = useColors();
  const { t } = useTranslation();
  const [view, setView] = useState<'points' | 'score'>('points');
  const { stats, opponentErrors = 0 } = useMemo(() => toMatch(live), [live]);
  const value = view === 'points' ? pointsOf : performanceScore;
  const rows = stats
    .flatMap((stat) => {
      const player = playerById.get(stat.playerId);
      const total = value(stat);
      return player && total !== 0 ? [{ player, total }] : [];
    })
    .sort((a, b) => b.total - a.total || a.player.number - b.player.number);
  const given = view === 'points' ? opponentErrors : 0;
  const max = Math.max(1, given, ...rows.map((r) => r.total));

  return (
    <View style={[styles.tally, { borderColor: colors.borderStrong }]}>
      <View style={styles.titleRow}>
        <Title>{t('desktop.live.matchPoints')}</Title>
        <Segmented
          label={t('desktop.live.matchPoints')}
          value={view}
          onChange={setView}
          options={[
            { value: 'points', label: t('report.col.points') },
            { value: 'score', label: t('desktop.col.score') },
          ]}
        />
      </View>
      <ScrollView style={styles.tallyRows}>
        {rows.length === 0 && given === 0 ? <T color="textMuted">{t('score.empty')}</T> : null}
        {rows.map(({ player, total }) => (
          <Meter
            key={player.id}
            leading={<Num>{player.number}</Num>}
            label={shortName(player)}
            labelWidth={96}
            display={String(total)}
            value={total}
            max={max}
            color={colors.primary}
          />
        ))}
        {given > 0 ? (
          <Meter
            leading={<Num>–</Num>}
            label={t('live.kind.opponentError')}
            labelWidth={96}
            display={String(given)}
            value={given}
            max={max}
            color={colors.textMuted}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

function KeyHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <View style={styles.keyHint}>
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
      <T size={12} color="textSecondary" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1, minWidth: 0 },
  grow: { flexGrow: 1 },
  page: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
  },
  sets: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, overflow: 'hidden' },
  set: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 30, paddingHorizontal: 10, borderRadius: 6 },
  cards: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 4 },
  panes: { flex: 1, flexDirection: 'row' },
  court: { flexGrow: 0, width: 300, borderRightWidth: 1 },
  courtBody: { flexGrow: 1, paddingTop: 12, paddingBottom: 14, paddingHorizontal: 16, gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  half: { gap: 2 },
  courtRow: { flexDirection: 'row', gap: 2 },
  cell: { flex: 1, height: 98, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  position: { position: 'absolute', top: 5, left: 7 },
  net: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  netLine: { flex: 1, height: 3 },
  bench: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  center: { flex: 1, minWidth: 0 },
  board: { flexDirection: 'row' },
  side: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 188,
    paddingHorizontal: 24,
    gap: 8,
  },
  sideText: { flex: 1, minWidth: 0, height: 140, justifyContent: 'space-between' },
  score: { lineHeight: 144, letterSpacing: -3 },
  addPoint: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 26, height: 22, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  hovered: { opacity: 0.94 },
  pressed: { opacity: 0.85 },
  // Both rows wrap when the window is too narrow for them, rather than being cut.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    minHeight: 52,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  action: { paddingHorizontal: 7 },
  describe: { paddingVertical: 16, paddingHorizontal: 20, gap: 14 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 6 },
  row: { flexDirection: 'row', gap: 12 },
  rowLabel: { width: 128, paddingTop: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingLeft: 12,
    paddingRight: 8,
    borderWidth: 1,
    borderRadius: 6,
  },
  keyOn: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    // Three to a line, whatever the pane's width.
    width: '32%',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 6,
  },
  playerCompact: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 6 },
  grade: { gap: 14, paddingTop: 14, borderTopWidth: 1 },
  graded: { paddingTop: 10 },
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 18,
    rowGap: 6,
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderTopWidth: 1,
  },
  keyHint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  log: { width: 312, borderLeftWidth: 1 },
  logTitle: { paddingTop: 14, paddingBottom: 8, paddingHorizontal: 16 },
  rallies: { flex: 1, borderTopWidth: 1 },
  rally: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 32, paddingHorizontal: 16, borderBottomWidth: 1 },
  rallyScore: { width: 46 },
  tally: { paddingTop: 12, paddingBottom: 12, paddingHorizontal: 16, gap: 4, borderTopWidth: 1 },
  tallyRows: { maxHeight: 210 },
});
