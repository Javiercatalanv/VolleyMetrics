import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router';
import {
  BarChart3,
  ClipboardList,
  Home,
  PlaySquare,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DockHeight, DockMaxWidth, useDockBottom } from '@/constants/layout';
import { FontSize, Fonts, IconSize, Motion, Radius, Spacing } from '@/constants/theme';
import { useColors, useScheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n/translations';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Dock order, left to right: Home sits in the middle. Kept separate from the
 * route order so Home can stay the navigator's first (initial) route.
 */
const ITEMS: { route: string; label: TranslationKey; icon: LucideIcon }[] = [
  { route: 'matches', label: 'tab.matches', icon: ClipboardList },
  { route: 'team', label: 'tab.team', icon: Users },
  { route: 'index', label: 'tab.home', icon: Home },
  { route: 'stats', label: 'tab.stats', icon: BarChart3 },
  { route: 'videos', label: 'tab.videos', icon: PlaySquare },
];

/** Inset of the active-tab highlight inside the dock's edge. */
const INSET = 6;
const SPRING = { damping: 22, stiffness: 260, mass: 0.9 };

/**
 * Floating, frosted "dock" tab bar in the spirit of iOS: it hovers over the
 * content with a material blur, and a highlight glides to the active tab.
 */
export function Dock({ state, navigation }: TabBarProps) {
  const colors = useColors();
  const scheme = useScheme();
  const dockBottom = useDockBottom();
  const reducedMotion = useReducedMotion();
  const { t } = useTranslation();

  const focusedRoute = state.routes[state.index]?.name;
  const activeIndex = Math.max(
    0,
    ITEMS.findIndex((item) => item.route === focusedRoute),
  );

  const [itemWidth, setItemWidth] = useState(0);
  const highlightX = useSharedValue(0);

  useEffect(() => {
    if (itemWidth === 0) return;
    const to = activeIndex * itemWidth;
    highlightX.set(reducedMotion ? withTiming(to, { duration: Motion.fast }) : withSpring(to, SPRING));
  }, [activeIndex, itemWidth, reducedMotion, highlightX]);

  const highlightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: highlightX.get() }],
  }));

  const onPress = (route: string) => {
    const target = state.routes.find((r) => r.name === route);
    if (!target) return;
    const event = navigation.emit({ type: 'tabPress', target: target.key, canPreventDefault: true });
    if (focusedRoute !== route && !event.defaultPrevented) {
      if (Platform.OS !== 'web') Haptics.selectionAsync();
      navigation.navigate(target.name, target.params);
    }
  };

  // Blur is native on iOS and backdrop-filter on web; Android's is too costly,
  // so it gets a near-opaque surface that still reads as a floating layer.
  const material =
    Platform.OS === 'android' ? (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]} />
    ) : (
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={Platform.OS === 'web' ? 40 : 80}
        tint={
          Platform.OS === 'ios'
            ? scheme === 'dark'
              ? 'systemChromeMaterialDark'
              : 'systemChromeMaterialLight'
            : scheme
        }
      />
    );

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: dockBottom }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.dock,
          {
            borderColor: scheme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
            shadowOpacity: scheme === 'dark' ? 0.5 : 0.14,
          },
        ]}>
        <View style={styles.clip}>
          {material}
          {Platform.OS !== 'android' ? (
            // A faint wash of surface colour keeps labels legible over busy content.
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.surface, opacity: scheme === 'dark' ? 0.35 : 0.55 },
              ]}
            />
          ) : null}
        </View>

        <View
          style={styles.row}
          onLayout={(event) => setItemWidth(event.nativeEvent.layout.width / ITEMS.length)}>
          {itemWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.highlight,
                { width: itemWidth - INSET, backgroundColor: colors.primarySoft },
                highlightStyle,
              ]}
            />
          ) : null}

          {ITEMS.map((item, index) => (
            <DockItem
              key={item.route}
              icon={item.icon}
              label={t(item.label)}
              focused={index === activeIndex}
              onPress={() => onPress(item.route)}
              onLongPress={() => {
                const target = state.routes.find((r) => r.name === item.route);
                if (target) navigation.emit({ type: 'tabLongPress', target: target.key });
              }}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function DockItem({
  icon: Icon,
  label,
  focused,
  onPress,
  onLongPress,
}: {
  icon: LucideIcon;
  label: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const color = focused ? colors.primaryTint : colors.textMuted;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        if (!reducedMotion) scale.set(withSpring(0.86, SPRING));
      }}
      onPressOut={() => {
        if (!reducedMotion) scale.set(withSpring(1, SPRING));
      }}
      style={styles.item}>
      <Animated.View style={iconStyle}>
        <Icon size={IconSize.lg} color={color} strokeWidth={focused ? 2.4 : 1.8} />
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        // "Estadísticas" is the longest label; it shrinks a touch rather than truncating.
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[
          styles.label,
          { color, fontFamily: focused ? Fonts.bodySemiBold : Fonts.bodyMedium },
        ]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  dock: {
    width: '100%',
    maxWidth: DockMaxWidth,
    height: DockHeight,
    borderRadius: Radius.xl + 8,
    borderWidth: StyleSheet.hairlineWidth,
    // Floating: the shadow is what lifts it off the page.
    shadowColor: '#000',
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  clip: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: Radius.xl + 8, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  highlight: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    // Centred in its slot: half the inset on each side.
    left: INSET / 2,
    borderRadius: Radius.xl,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: FontSize.xs - 1, lineHeight: 14 },
});
