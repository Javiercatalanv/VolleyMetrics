import * as Haptics from 'expo-haptics';
import { Trash2 } from 'lucide-react-native';
import { useCallback, useRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { Text } from './text';

/** Width of the red action revealed behind the row when it is swiped left. */
const ACTION_WIDTH = 88;
/** Finger travel (px) before a sideways drag counts as a swipe rather than a tap wobble. */
const SWIPE_START_DISTANCE = 24;
/** Any press that moved further than this was a drag, never a tap. */
const TAP_SLOP = 10;

/**
 * For a list of swipeable rows: keeps only one row open at a time.
 * Pass `onSwipeOpen` to every row, and call `forget` when the open row is deleted.
 */
export function useSingleOpenRow() {
  const openRow = useRef<SwipeableMethods | null>(null);

  const onSwipeOpen = useCallback((methods: SwipeableMethods) => {
    if (openRow.current && openRow.current !== methods) openRow.current.close();
    openRow.current = methods;
  }, []);

  const forget = useCallback(() => {
    openRow.current = null;
  }, []);

  return { onSwipeOpen, forget };
}

/**
 * A tappable row. With `onDelete` set, it can also be swiped left to reveal a Delete action.
 * A swipe never counts as a tap, so dragging the row can't open it by accident.
 */
export function SwipeToDelete({
  children,
  accessibilityLabel,
  onPress,
  onDelete,
  onSwipeOpen,
}: {
  children: ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  onDelete?: () => void;
  /** Lets the list close whichever row was open before this one. */
  onSwipeOpen?: (methods: SwipeableMethods) => void;
}) {
  const { t } = useTranslation();
  const swipeable = useRef<SwipeableMethods>(null);

  // Remember where the finger went down and whether the row is being dragged
  // or sits open, and drop the tap if so.
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const swiping = useRef(false);
  const open = useRef(false);

  const handlePressIn = (event: GestureResponderEvent) => {
    pressStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };

  const handlePress = (event: GestureResponderEvent) => {
    const start = pressStart.current;
    pressStart.current = null;
    if (swiping.current) return;
    if (open.current) {
      // Tapping an open row just slides it back.
      swipeable.current?.close();
      return;
    }
    if (
      start &&
      (Math.abs(event.nativeEvent.pageX - start.x) > TAP_SLOP ||
        Math.abs(event.nativeEvent.pageY - start.y) > TAP_SLOP)
    ) {
      return;
    }
    onPress();
  };

  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Screen readers can't swipe, so the delete is offered as a custom action.
      accessibilityActions={onDelete ? [{ name: 'delete', label: t('common.delete') }] : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'delete') onDelete?.();
      }}
      onPressIn={handlePressIn}
      onPress={handlePress}
      style={({ pressed }) => pressed && styles.pressed}>
      {children}
    </Pressable>
  );

  if (!onDelete) return row;

  return (
    <Swipeable
      ref={swipeable}
      friction={2}
      // The row must travel most of the action's width to snap open (~130px of finger).
      rightThreshold={ACTION_WIDTH * 0.75}
      dragOffsetFromRightEdge={SWIPE_START_DISTANCE}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => (swiping.current = true)}
      onSwipeableCloseStartDrag={() => (swiping.current = true)}
      onSwipeableOpen={() => {
        swiping.current = false;
        open.current = true;
      }}
      onSwipeableClose={() => {
        swiping.current = false;
        open.current = false;
      }}
      onSwipeableWillOpen={() => {
        if (Platform.OS !== 'web') Haptics.selectionAsync();
        if (swipeable.current) onSwipeOpen?.(swipeable.current);
      }}
      renderRightActions={(_progress, translation) => (
        <DeleteAction
          translation={translation}
          label={t('common.delete')}
          onPress={() => {
            swipeable.current?.close();
            onDelete();
          }}
        />
      )}>
      {row}
    </Swipeable>
  );
}

function DeleteAction({
  translation,
  label,
  onPress,
}: {
  translation: SharedValue<number>;
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();

  // The icon grows in as the row slides away, so the action reads as "revealed".
  const contentStyle = useAnimatedStyle(() => {
    const progress = interpolate(-translation.value, [0, ACTION_WIDTH], [0, 1], 'clamp');
    return { opacity: progress, transform: [{ scale: 0.6 + progress * 0.4 }] };
  });

  return (
    <View style={styles.actionSlot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: colors.danger },
          pressed && styles.pressed,
        ]}>
        <Animated.View style={[styles.actionContent, contentStyle]}>
          <Trash2 size={IconSize.lg} color={colors.onDanger} strokeWidth={2} />
          <Text variant="caption" style={{ color: colors.onDanger }}>
            {label}
          </Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  actionSlot: { width: ACTION_WIDTH, paddingLeft: Spacing.sm },
  action: { flex: 1, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  actionContent: { alignItems: 'center', gap: 2 },
});
