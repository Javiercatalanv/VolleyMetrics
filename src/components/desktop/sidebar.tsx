import { usePathname, useRouter, type Href } from 'expo-router';
import {
  BarChart3,
  ClipboardList,
  Home,
  Pencil,
  PlaySquare,
  Plus,
  Radio,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { SidebarWidth } from '@/constants/layout';
import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';
import { currentScore, currentSetIndex } from '@/lib/live';
import { useLiveStore } from '@/store/useLiveStore';
import { useActiveCategory, useTeamStore } from '@/store/useTeamStore';

const NAV: { href: Href; label: TranslationKey; icon: LucideIcon; match: (path: string) => boolean }[] = [
  { href: '/', label: 'tab.home', icon: Home, match: (p) => p === '/' },
  { href: '/matches', label: 'tab.matches', icon: ClipboardList, match: (p) => p.startsWith('/match') },
  { href: '/team', label: 'tab.team', icon: Users, match: (p) => p === '/team' || p.startsWith('/player') },
  { href: '/stats', label: 'tab.stats', icon: BarChart3, match: (p) => p === '/stats' },
  { href: '/videos', label: 'tab.videos', icon: PlaySquare, match: (p) => p === '/videos' },
];

/**
 * The desktop app's frame: always there, whatever page is open. It holds what
 * the phone spreads across the dock and the top of each tab — where to go, which
 * squad, and the match in progress — so the pages can be all content.
 */
export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const colors = useColors();
  const { t } = useTranslation();

  const categories = useTeamStore((s) => s.categories);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);
  const active = useActiveCategory();

  return (
    <View style={[styles.sidebar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.brand}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <Image
            source={require('@/assets/images/ball-mark.png')}
            style={styles.logoMark}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
        <Text variant="heading" accessibilityRole="header">
          VolleyMetrics
        </Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View accessibilityRole="menu" style={styles.group}>
          {NAV.map((item) => (
            <NavItem
              key={item.label}
              icon={item.icon}
              label={t(item.label)}
              selected={item.match(pathname)}
              onPress={() => router.navigate(item.href)}
            />
          ))}
        </View>

        <View style={styles.group}>
          <Text variant="caption" color="textMuted" uppercase style={styles.groupLabel}>
            {t('categories.title')}
          </Text>
          {categories.map((category) => (
            <NavItem
              key={category.id}
              label={category.name}
              selected={category.id === active?.id}
              swatch
              onPress={() => setActiveCategory(category.id)}
              trailing={{
                icon: Pencil,
                label: t('categories.edit'),
                onPress: () => router.push({ pathname: '/category/edit', params: { id: category.id } }),
              }}
            />
          ))}
          <NavItem icon={Plus} label={t('categories.new')} muted onPress={() => router.push('/category/edit')} />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <LiveCard />
        <NavItem
          icon={Settings}
          label={t('common.settings')}
          selected={pathname === '/settings'}
          onPress={() => router.navigate('/settings')}
        />
      </View>
    </View>
  );
}

/** The match being scored, from any category: one click back into it. */
function LiveCard() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useTranslation();
  const live = useLiveStore((s) => s.live);
  const setActiveCategory = useTeamStore((s) => s.setActiveCategory);
  if (!live) return null;

  const score = currentScore(live);
  const set = currentSetIndex(live) + 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('live.inProgress')}: ${t('common.vs')} ${live.opponent}, ${t('live.setN', { n: set })}, ${score.us}-${score.them}. ${t('live.resume')}`}
      onPress={() => {
        if (live.categoryId) setActiveCategory(live.categoryId);
        router.navigate('/match/live');
      }}
      style={({ hovered, pressed }) => [
        styles.live,
        { backgroundColor: colors.primary },
        (hovered || pressed) && styles.liveHover,
      ]}>
      <View style={styles.liveTop}>
        <Radio size={IconSize.sm} color={colors.onPrimary} strokeWidth={2.5} />
        <Text variant="caption" uppercase style={{ color: colors.onPrimary }}>
          {t('live.inProgress')}
        </Text>
      </View>
      <View style={styles.liveBottom}>
        <Text variant="subheading" numberOfLines={1} style={[styles.flex, { color: colors.onPrimary }]}>
          {t('common.vs')} {live.opponent}
        </Text>
        <Text variant="heading" style={{ color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
          {score.us}–{score.them}
        </Text>
      </View>
    </Pressable>
  );
}

function NavItem({
  icon: Icon,
  label,
  selected,
  muted,
  swatch,
  trailing,
  onPress,
}: {
  icon?: LucideIcon;
  label: string;
  selected?: boolean;
  muted?: boolean;
  /** A coloured dot instead of an icon, for a squad. */
  swatch?: boolean;
  /** A small action shown on hover, like renaming a squad. */
  trailing?: { icon: LucideIcon; label: string; onPress: () => void };
  onPress: () => void;
}) {
  const colors = useColors();
  const [hovered, setHovered] = useState(false);
  const fg = selected ? colors.primaryTint : muted ? colors.textMuted : colors.textSecondary;
  const hover = { onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false) };

  return (
    // The trailing action sits beside the item's button, not inside it: a button can't hold buttons.
    <View
      style={[
        styles.itemWrap,
        selected ? { backgroundColor: colors.primarySoft } : hovered && { backgroundColor: colors.surfaceAlt },
      ]}>
      <Pressable
        {...hover}
        accessibilityRole="menuitem"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={onPress}
        style={styles.item}>
        {swatch ? (
          <View style={styles.iconBox}>
            <View style={[styles.swatch, { backgroundColor: selected ? colors.primary : colors.borderStrong }]} />
          </View>
        ) : Icon ? (
          <View style={styles.iconBox}>
            <Icon size={IconSize.md} color={fg} strokeWidth={selected ? 2.4 : 2} />
          </View>
        ) : null}
        <Text
          variant={selected ? 'bodyStrong' : 'body'}
          numberOfLines={1}
          style={[styles.flex, { color: selected ? colors.primaryTint : muted ? colors.textMuted : colors.text }]}>
          {label}
        </Text>
      </Pressable>
      {trailing ? (
        <Pressable
          {...hover}
          accessibilityRole="button"
          accessibilityLabel={`${trailing.label}: ${label}`}
          onPress={trailing.onPress}
          style={({ hovered: over }) => [
            styles.trailing,
            over && { backgroundColor: colors.surfaceSunken },
            !hovered && styles.hidden,
          ]}>
          <trailing.icon size={IconSize.sm} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: { width: SidebarWidth, borderRightWidth: StyleSheet.hairlineWidth },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  logo: { width: 32, height: 32, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  logoMark: { width: 22, height: 22 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.sm, gap: Spacing.xl, paddingBottom: Spacing.lg },
  group: { gap: 2 },
  groupLabel: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xs, letterSpacing: 1 },
  itemWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.sm },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
  },
  hidden: { opacity: 0 },
  iconBox: { width: IconSize.md, alignItems: 'center' },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  trailing: {
    width: 26,
    height: 26,
    marginRight: Spacing.xs,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  footer: { padding: Spacing.sm, gap: Spacing.sm },
  live: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  liveHover: { opacity: 0.9 },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  liveBottom: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
