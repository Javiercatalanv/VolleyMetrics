import { usePathname, useRouter, type Href } from 'expo-router';
import {
  BarChart3,
  ClipboardList,
  Home,
  Pencil,
  PlaySquare,
  Radio,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { DIALOG_WIDTH } from '@/constants/layout';
import { useColors } from '@/hooks/use-theme';
import { useLiveGuard } from '@/hooks/use-live-guard';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { menuShortcut } from '@/lib/desktop-keys';
import { currentScore, currentSetIndex } from '@/lib/live';
import { useLiveStore } from '@/store/useLiveStore';
import { useActiveCategory, useTeamStore } from '@/store/useTeamStore';

import { Select, T } from './ui';

const NAV: { href: Href; label: TranslationKey; icon: LucideIcon; key: string; match: (path: string) => boolean }[] = [
  { href: '/', label: 'tab.home', icon: Home, key: '1', match: (p) => p === '/' },
  { href: '/matches', label: 'tab.matches', icon: ClipboardList, key: '2', match: (p) => p.startsWith('/match') },
  { href: '/team', label: 'tab.team', icon: Users, key: '3', match: (p) => p === '/team' || p.startsWith('/player') },
  { href: '/stats', label: 'tab.stats', icon: BarChart3, key: '4', match: (p) => p === '/stats' },
  { href: '/videos', label: 'tab.videos', icon: PlaySquare, key: '5', match: (p) => p === '/videos' },
];

/** Below this window width the sidebar keeps only its icons, and the page gets the room. */
const RAIL_BELOW = 1000;
const NEW_SQUAD = 'new';

/**
 * The desktop app's frame, there whatever page is open: which squad, where to
 * go, and the match being scored — or the button that starts one, in the same
 * place. While scoring it shrinks to icons.
 */
export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();

  const categories = useTeamStore((s) => s.categories);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);
  const active = useActiveCategory();

  // A form is a dialog over a page: the sidebar goes on showing the page.
  const [page, setPage] = useState(pathname);
  if (page !== pathname && !DIALOG_WIDTH[pathname.slice(1)]) setPage(pathname);
  const scoring = page === '/match/live';
  const rail = scoring || width < RAIL_BELOW;

  return (
    <View
      style={[
        styles.sidebar,
        rail && styles.rail,
        { backgroundColor: colors.sidebar, borderColor: colors.sidebarAlt },
      ]}>
      <View style={[styles.brand, rail && styles.brandRail]}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <Image
            source={require('@/assets/images/ball-mark.png')}
            style={styles.logoMark}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
        {rail ? null : (
          <T size={20} weight="display" tint={colors.onSidebar}>
            VolleyMetrics
          </T>
        )}
      </View>

      {rail ? null : (
        <View style={styles.squad}>
          <View style={styles.squadLabel}>
            <T size={12} tint={colors.onSidebarMuted}>
              {t('desktop.squad')}
            </T>
            {active ? (
              <SideIcon
                icon={Pencil}
                size={13}
                label={`${t('categories.edit')}: ${active.name}`}
                onPress={() => router.push({ pathname: '/category/edit', params: { id: active.id } })}
              />
            ) : null}
          </View>
          <Select
            label={t('desktop.squad')}
            tone="sidebar"
            width="100%"
            height={36}
            value={active?.id ?? ''}
            onChange={(id) => (id === NEW_SQUAD ? router.push('/category/edit') : setActiveCategory(id))}
            options={[
              ...categories.map((c) => ({ value: c.id, label: c.name })),
              { value: NEW_SQUAD, label: `${t('categories.new')}…` },
            ]}
          />
        </View>
      )}

      <View accessibilityRole="menu" style={styles.nav}>
        {NAV.map((item) => {
          const selected = item.match(page);
          const label = t(item.label);
          const keys = menuShortcut(item.key);
          return (
            <Pressable
              key={item.label}
              accessibilityRole="menuitem"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => router.navigate(item.href)}
              {...(rail ? { title: label } : {})}
              style={({ hovered }) => [
                styles.item,
                rail && styles.itemRail,
                selected
                  ? { backgroundColor: colors.primary }
                  : hovered && { backgroundColor: colors.sidebarAlt },
              ]}>
              <item.icon
                size={rail ? 18 : 17}
                color={selected ? colors.onPrimary : colors.onSidebarMuted}
                strokeWidth={2}
              />
              {rail ? null : (
                <>
                  <T
                    size={14}
                    weight={selected ? 'semibold' : 'medium'}
                    tint={selected ? colors.onPrimary : colors.onSidebarMuted}
                    numberOfLines={1}
                    style={styles.flex}>
                    {label}
                  </T>
                  {keys ? (
                    <T size={12} tint={selected ? colors.onBoardMuted : colors.onSidebarMuted}>
                      {keys}
                    </T>
                  ) : null}
                </>
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.flex} />

      {scoring ? null : <LiveAction rail={rail} />}

      <View style={[styles.footer, rail && styles.footerRail]}>
        {rail ? null : (
          <T size={12} tint={colors.onSidebarMuted} numberOfLines={1} style={styles.flex}>
            {t('desktop.credit')}
          </T>
        )}
        <SideIcon
          icon={Settings}
          size={17}
          label={t('common.settings')}
          selected={pathname === '/settings'}
          onPress={() => router.navigate('/settings')}
        />
      </View>
    </View>
  );
}

/** Starts a live match, or — once one is being scored, in any squad — goes back into it. */
function LiveAction({ rail }: { rail: boolean }) {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const guardLive = useLiveGuard();
  const live = useLiveStore((s) => s.live);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);

  if (!live) {
    const keys = menuShortcut('N');
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('live.new')}
        onPress={() => guardLive(() => router.push('/match/live-setup'))}
        {...(rail ? { title: t('live.new') } : {})}
        style={({ hovered }) => [
          styles.start,
          rail && styles.itemRail,
          { backgroundColor: colors.primary },
          hovered && styles.hovered,
        ]}>
        <Radio size={17} color={colors.onPrimary} />
        {rail ? null : (
          <>
            <T size={14} weight="semibold" tint={colors.onPrimary} style={styles.flex}>
              {t('live.new')}
            </T>
            {keys ? (
              <T size={12} tint={colors.onBoardMuted}>
                {keys}
              </T>
            ) : null}
          </>
        )}
      </Pressable>
    );
  }

  const score = currentScore(live);
  const set = t('live.setN', { n: currentSetIndex(live) + 1 });
  const rival = `${t('common.vs')} ${live.opponent}`;
  const label = `${t('live.inProgress')}: ${rival}, ${set}, ${score.us}-${score.them}. ${t('live.resume')}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (live.categoryId) setActiveCategory(live.categoryId);
        router.navigate('/match/live');
      }}
      {...(rail ? { title: label } : {})}
      style={({ hovered }) => [
        rail ? [styles.start, styles.itemRail] : styles.live,
        { backgroundColor: colors.primary },
        hovered && styles.hovered,
      ]}>
      {rail ? (
        <Radio size={18} color={colors.onPrimary} />
      ) : (
        <>
          <View style={styles.liveTop}>
            <Radio size={14} color={colors.onPrimary} strokeWidth={2.5} />
            <T size={12} weight="semibold" tint={colors.onPrimary} numberOfLines={1}>
              {t('live.inProgress')} · {set}
            </T>
          </View>
          <View style={styles.liveBottom}>
            <T weight="semibold" tint={colors.onPrimary} numberOfLines={1} style={styles.flex}>
              {rival}
            </T>
            <T size={24} weight="display" tint={colors.onPrimary}>
              {score.us}–{score.them}
            </T>
          </View>
        </>
      )}
    </Pressable>
  );
}

function SideIcon({
  icon: Icon,
  size,
  label,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  size: number;
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      {...{ title: label }}
      style={({ hovered }) => [styles.sideIcon, (hovered || selected) && { backgroundColor: colors.sidebarAlt }]}>
      <Icon size={size} color={selected ? colors.onSidebar : colors.onSidebarMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  sidebar: { width: 216, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 12, gap: 20, borderRightWidth: 1 },
  rail: { width: 56, paddingHorizontal: 9, paddingTop: 12, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  brandRail: { paddingHorizontal: 0, justifyContent: 'center' },
  logo: { width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  logoMark: { width: 20, height: 20 },
  squad: { gap: 4 },
  squadLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 4 },
  nav: { gap: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 34, paddingHorizontal: 10, borderRadius: 6 },
  itemRail: { height: 36, paddingHorizontal: 0, justifyContent: 'center' },
  start: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 40, paddingHorizontal: 12, borderRadius: 8 },
  live: { borderRadius: 8, padding: 12, gap: 6 },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveBottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hovered: { opacity: 0.88 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  footerRail: { paddingLeft: 0, justifyContent: 'center' },
  sideIcon: { width: 26, height: 26, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
