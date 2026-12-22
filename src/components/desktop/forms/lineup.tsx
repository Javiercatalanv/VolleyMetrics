import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { LineupState } from '@/hooks/forms/use-lineup';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { BACK_ROW, FRONT_ROW } from '@/lib/rotation';
import { POSITIONS, type Player, type Position } from '@/types';

import { DButton, Input, Select, T } from '../ui';
import { Labeled } from './parts';

const NOBODY = '';
/** The entry that adds someone new instead of picking from the squad. */
const ADD = '+';

/** The net, at the top of a half court seen from its own side. */
export function Net() {
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.net}>
      <View style={[styles.netLine, { backgroundColor: colors.text }]} />
      <T size={11} weight="semibold" color="textSecondary">
        {t('rotation.net')}
      </T>
      <View style={[styles.netLine, { backgroundColor: colors.text }]} />
    </View>
  );
}

/** A half court: 4-3-2 along the net, 5-6-1 behind. */
export function HalfCourt({ cell }: { cell: (position: number) => React.ReactNode }) {
  return (
    <View style={styles.court}>
      <View style={styles.courtRow}>{FRONT_ROW.map(cell)}</View>
      <View style={styles.courtRow}>{BACK_ROW.map(cell)}</View>
    </View>
  );
}

/** Someone who isn't in the squad yet, added without leaving the line-up. */
function AddPlayer({ lineup, empty, onChange }: { lineup: LineupState; empty: boolean; onChange?: () => void }) {
  const colors = useColors();
  const { t } = useTranslation();
  const { adding } = lineup;
  if (!adding) return null;
  const edit = (patch: Parameters<LineupState['editAdding']>[0]) => {
    lineup.editAdding(patch);
    onChange?.();
  };
  return (
    <div
      // Enter adds the player here; the dialog's own Enter would start the match.
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        lineup.add();
        onChange?.();
      }}>
      <View style={[styles.add, { borderColor: colors.borderStrong }]}>
        <T weight="semibold">
          {adding.target === 'libero'
            ? t('desktop.live.newLibero')
            : t('desktop.live.newPlayer', { n: adding.target + 1 })}
        </T>
        <View style={styles.addRow}>
          <Labeled label={t('team.number')} style={styles.addNumber}>
            <Input
              // Its own box for each position, so the cursor lands on the next one.
              key={adding.target}
              label={t('team.number')}
              value={adding.number}
              onChange={(value) => edit({ number: value.replace(/\D/g, '').slice(0, 2) })}
              autoFocus={adding.focus}
            />
          </Labeled>
          <Labeled grow label={t('desktop.live.newName')}>
            <Input
              label={t('desktop.live.newName')}
              placeholder={t('team.namePlaceholder')}
              value={adding.name}
              onChange={(name) => edit({ name })}
            />
          </Labeled>
          <Labeled grow label={t('desktop.live.playsAs')}>
            <Select<Position | ''>
              label={t('desktop.live.playsAs')}
              width="100%"
              value={adding.position}
              onChange={(position) => edit({ position })}
              options={[
                { value: '', label: t('desktop.live.choose') },
                ...POSITIONS.map((value) => ({ value, label: t(`position.${value}`) })),
              ]}
            />
          </Labeled>
        </View>
        <View style={styles.addRow}>
          <T
            size={12}
            color={adding.error ? 'dangerTint' : 'textMuted'}
            accessibilityRole={adding.error ? 'alert' : undefined}
            style={styles.addNote}>
            {adding.error ?? t(empty ? 'desktop.live.newHintEmpty' : 'desktop.live.newHint')}
          </T>
          <DButton
            label={t('common.cancel')}
            small
            onPress={() => {
              lineup.cancelAdding();
              onChange?.();
            }}
          />
          <DButton
            label={t('common.add')}
            icon={Plus}
            small
            variant="primary"
            onPress={() => {
              lineup.add();
              onChange?.();
            }}
          />
        </View>
      </View>
    </div>
  );
}

/** Our six, each position with its own list to pick from, and the Libero under them. */
export function LineupEditor({
  lineup,
  roster,
  playerById,
  serving,
  onChange,
}: {
  lineup: LineupState;
  roster: Player[];
  playerById: Map<string, Player>;
  /** Whether we serve: position 1 is drawn as the server. */
  serving: boolean;
  /** Anything changed, so an earlier error no longer applies. */
  onChange?: () => void;
}) {
  const colors = useColors();
  const { t } = useTranslation();
  const { us, inLineup, bench, libero, liberoFor } = lineup;

  const cell = (position: number) => {
    const index = position - 1;
    const id = us[index];
    const player = id ? playerById.get(id) : undefined;
    const serves = serving && position === 1;
    return (
      <View key={position} style={[styles.cell, { backgroundColor: serves ? colors.primary : colors.surfaceAlt }]}>
        <T size={12} tint={serves ? colors.onBoardMuted : colors.textSecondary} numberOfLines={1}>
          {t(serves ? 'desktop.live.positionServes' : 'rotation.position', { n: position })}
        </T>
        <T size={30} weight="display" tint={serves ? colors.onPrimary : player ? colors.text : colors.textMuted}>
          {player?.number ?? '—'}
        </T>
        <Select
          label={t('rotation.position', { n: position })}
          width="100%"
          height={26}
          value={id ?? NOBODY}
          onChange={(value) => {
            if (value === ADD) return lineup.startAdding(index);
            lineup.setUs(lineup.placed(index, value || null));
            onChange?.();
          }}
          options={[
            { value: NOBODY, label: t('desktop.live.empty') },
            ...roster.map((p) => ({ value: p.id, label: `${p.number} ${p.name}` })),
            { value: ADD, label: t('desktop.live.addPlayer') },
          ]}
        />
      </View>
    );
  };

  return (
    <View style={styles.editor}>
      <Net />
      <HalfCourt cell={cell} />
      <AddPlayer lineup={lineup} empty={roster.length === 0} onChange={onChange} />
      <View style={styles.pair}>
        <Labeled grow label={t('rotation.libero')}>
          <Select
            label={t('rotation.libero')}
            width="100%"
            value={libero ?? NOBODY}
            onChange={(value) => {
              if (value === ADD) return lineup.startAdding('libero');
              lineup.setLibero(value || null);
              onChange?.();
            }}
            options={[
              { value: NOBODY, label: t('rotation.liberoNone') },
              ...bench.map((p) => ({ value: p.id, label: `${p.number} ${p.name}` })),
              { value: ADD, label: t('desktop.live.addPlayer') },
            ]}
          />
        </Labeled>
        {/* Only once there is a Libero and someone to come on for: empty, it looks broken. */}
        {libero && inLineup.length > 0 ? (
          <Labeled grow label={t('rotation.liberoFor')}>
            <View style={styles.liberoFor}>
              {inLineup.map((id) => {
                const player = playerById.get(id);
                const on = liberoFor.includes(id);
                return player ? (
                  <DButton
                    key={id}
                    label={String(player.number)}
                    small
                    variant={on ? 'primary' : 'default'}
                    onPress={() => {
                      lineup.setLiberoFor(on ? liberoFor.filter((x) => x !== id) : [...liberoFor, id]);
                      onChange?.();
                    }}
                    style={styles.liberoNumber}
                  />
                ) : null;
              })}
            </View>
          </Labeled>
        ) : (
          <View style={styles.flex} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  editor: { gap: 10 },
  add: { gap: 10, padding: 12, borderWidth: 1, borderRadius: 8 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addNumber: { width: 64 },
  addNote: { flex: 1, minWidth: 0 },
  net: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  netLine: { flex: 1, height: 3 },
  court: { gap: 3 },
  courtRow: { flexDirection: 'row', gap: 3 },
  cell: { flex: 1, minWidth: 0, height: 104, padding: 8, justifyContent: 'space-between' },
  pair: { flexDirection: 'row', gap: 12 },
  liberoFor: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, minHeight: 32, alignItems: 'center' },
  liberoNumber: { minWidth: 30, paddingHorizontal: 6 },
});
