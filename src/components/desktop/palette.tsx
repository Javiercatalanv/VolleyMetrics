import { usePathname, useRouter } from 'expo-router';
import { CalendarPlus, ClipboardList, Radio, Search, Settings, UserPlus, type LucideIcon } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { shortDate } from '@/lib/format';
import { positionLabels } from '@/lib/positions';
import { findIn, searchClub } from '@/lib/search';
import { matchResult, setsLost, setsWon } from '@/lib/stats';
import { usePalette } from '@/store/usePalette';
import { useCategoryMatches, useCategoryPlayers } from '@/store/useTeamStore';

import { Kbd, Num, T, useOpen } from './ui';

interface Hit {
  key: string;
  group: string;
  title: string;
  detail: string;
  icon?: LucideIcon;
  leading?: ReactNode;
  run: () => void;
}

/** ⌘K, from any page: jumps to a match or a player of this squad, or starts something. */
export function Palette() {
  const open = usePalette((s) => s.open);
  const show = usePalette((s) => s.show);
  const hide = usePalette((s) => s.hide);
  const pathname = usePathname();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show]);

  // Going anywhere closes it, whoever asked.
  useEffect(() => hide(), [pathname, hide]);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={hide}>
      {open ? <Box onClose={hide} /> : null}
    </Modal>
  );
}

function Box({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const colors = useColors();
  const { t, locale } = useTranslation();
  const guardLive = useLiveGuard();
  const go = useOpen();
  const matches = useCategoryMatches();
  const players = useCategoryPlayers();
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);

  const hits = useMemo<Hit[]>(() => {
    const found = searchClub({ matches, players }, query);
    const actions: Omit<Hit, 'group' | 'detail'>[] = [
      { key: 'live', title: t('live.new'), icon: Radio, run: () => guardLive(() => router.push('/match/live-setup')) },
      { key: 'match', title: t('live.finished'), icon: CalendarPlus, run: () => router.push('/match/edit') },
      { key: 'player', title: t('team.new'), icon: UserPlus, run: () => router.push('/player/edit') },
      { key: 'settings', title: t('common.settings'), icon: Settings, run: () => router.navigate('/settings') },
    ];
    return [
      ...found.matches.map((m) => ({
        key: m.id,
        group: t('matches.title'),
        title: `${t('common.vs')} ${m.opponent}`,
        detail: `${shortDate(m.date, locale)} · ${t(`matches.${matchResult(m)}`)} ${setsWon(m)}–${setsLost(m)}`,
        icon: ClipboardList,
        run: () => go.match(m.id),
      })),
      ...found.players.map((p) => ({
        key: p.id,
        group: t('desktop.player'),
        title: p.name,
        detail: `${positionLabels(t, p.positions)}${p.active ? '' : ` · ${t('team.inactive')}`}`,
        leading: <Num>{p.number}</Num>,
        run: () => go.player(p.id),
      })),
      ...actions
        .filter((a) => !query.trim() || findIn(a.title, query))
        .map((a) => ({ ...a, group: t('desktop.actions'), detail: '' })),
    ];
    // The routers and guards are rebuilt every render; what's found only depends on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches, players, query, t, locale]);

  const current = Math.min(at, Math.max(0, hits.length - 1));
  const run = (hit: Hit | undefined) => {
    if (!hit) return;
    onClose();
    hit.run();
  };

  return (
    <View style={styles.root}>
      <Pressable accessibilityLabel={t('desktop.goBack')} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
      <View
        accessibilityLabel={t('desktop.searchTitle')}
        style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.field, { borderColor: colors.border }]}>
          <Search size={18} color={colors.textSecondary} />
          <input
            autoFocus
            aria-label={t('desktop.search')}
            placeholder={t('desktop.search')}
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setAt(0);
            }}
            onKeyDown={(event) => {
              const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
              if (step) {
                event.preventDefault();
                setAt((current + step + hits.length) % Math.max(1, hits.length));
              } else if (event.key === 'Enter') {
                event.preventDefault();
                run(hits[current]);
              }
            }}
            style={{
              flex: 1,
              minWidth: 0,
              height: 40,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: colors.text,
              fontFamily: Fonts.bodyMedium,
              fontSize: 18,
            }}
          />
          <Kbd>Esc</Kbd>
        </View>
        <View style={styles.hits}>
          {hits.length === 0 ? (
            <T color="textMuted" style={styles.nothing}>
              {t('desktop.searchNothing')}
            </T>
          ) : null}
          {hits.map((hit, index) => (
            <View key={hit.key}>
              {hits[index - 1]?.group !== hit.group ? (
                <T size={12} weight="semibold" color="textMuted" style={styles.group}>
                  {hit.group}
                </T>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: index === current }}
                onHoverIn={() => setAt(index)}
                onPress={() => run(hit)}
                style={[styles.hit, index === current && { backgroundColor: colors.selected }]}>
                <View style={styles.hitIcon}>
                  {hit.leading ?? (hit.icon ? <hit.icon size={17} color={colors.textSecondary} /> : null)}
                </View>
                <T size={14} numberOfLines={1} style={styles.flex}>
                  <Marked text={hit.title} query={query} />
                </T>
                <T color="textSecondary" numberOfLines={1}>
                  {hit.detail}
                </T>
              </Pressable>
            </View>
          ))}
        </View>
        <View style={[styles.keys, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          <T size={12} color="textSecondary" style={styles.keyText}>
            {t('desktop.searchMove')}
          </T>
          <Kbd>↵</Kbd>
          <T size={12} color="textSecondary">
            {t('desktop.searchOpen')}
          </T>
        </View>
      </View>
    </View>
  );
}

function Marked({ text, query }: { text: string; query: string }) {
  const range = findIn(text, query);
  if (!range) return text;
  return (
    <>
      {text.slice(0, range[0])}
      <T size={14} weight="semibold">
        {text.slice(...range)}
      </T>
      {text.slice(range[1])}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  root: { flex: 1, alignItems: 'center', paddingTop: 120, paddingHorizontal: 24 },
  box: {
    width: '100%',
    maxWidth: 640,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
  },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, paddingHorizontal: 20, borderBottomWidth: 1 },
  hits: { paddingHorizontal: 8, paddingTop: 4, paddingBottom: 10 },
  nothing: { padding: 12 },
  group: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 42, paddingHorizontal: 12, borderRadius: 6 },
  hitIcon: { width: 24, alignItems: 'center' },
  keys: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 20, borderTopWidth: 1 },
  keyText: { marginRight: 14 },
});
