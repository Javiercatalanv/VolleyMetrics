import { StyleSheet, View } from 'react-native';

import type { LineupState } from '@/hooks/forms/use-lineup';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { BACK_ROW, FRONT_ROW } from '@/lib/rotation';
import type { Player } from '@/types';

import { DButton, Select, T } from '../ui';
import { Labeled } from './parts';

const NOBODY = '';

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
            lineup.setUs(lineup.placed(index, value || null));
            onChange?.();
          }}
          options={[
            { value: NOBODY, label: t('desktop.live.empty') },
            ...roster.map((p) => ({ value: p.id, label: `${p.number} ${p.name}` })),
          ]}
        />
      </View>
    );
  };

  return (
    <View style={styles.editor}>
      <Net />
      <HalfCourt cell={cell} />
      <View style={styles.pair}>
        <Labeled grow label={t('rotation.libero')}>
          <Select
            label={t('rotation.libero')}
            width="100%"
            value={libero ?? NOBODY}
            onChange={(value) => {
              lineup.setLibero(value || null);
              onChange?.();
            }}
            options={[
              { value: NOBODY, label: t('rotation.liberoNone') },
              ...bench.map((p) => ({ value: p.id, label: `${p.number} ${p.name}` })),
            ]}
          />
        </Labeled>
        <Labeled grow label={t('rotation.liberoFor')}>
          <View style={styles.liberoFor}>
            {libero
              ? inLineup.map((id) => {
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
                })
              : null}
          </View>
        </Labeled>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: 10 },
  net: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  netLine: { flex: 1, height: 3 },
  court: { gap: 3 },
  courtRow: { flexDirection: 'row', gap: 3 },
  cell: { flex: 1, minWidth: 0, height: 104, padding: 8, justifyContent: 'space-between' },
  pair: { flexDirection: 'row', gap: 12 },
  liberoFor: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, minHeight: 32, alignItems: 'center' },
  liberoNumber: { minWidth: 30, paddingHorizontal: 6 },
});
