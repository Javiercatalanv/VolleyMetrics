import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, useReducedMotion } from 'react-native-reanimated';

import { useDockTop, useSidePadding } from '@/constants/layout';
import { Radius, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { Text } from './text';

interface ToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Auto-dismiss window; inside the 3-5s band recommended for snackbars. */
  duration?: number;
}

const ToastContext = createContext<(options: ToastOptions) => void>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((options: ToastOptions) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(options);
    timer.current = setTimeout(() => setToast(null), options.duration ?? 4000);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? <Toast toast={toast} onDismiss={dismiss} /> : null}
    </ToastContext.Provider>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastOptions; onDismiss: () => void }) {
  const colors = useColors();
  const dockTop = useDockTop();
  const side = useSidePadding();
  const reducedMotion = useReducedMotion();

  return (
    <Animated.View
      pointerEvents="box-none"
      // aria-live equivalent: announced without stealing focus.
      accessibilityLiveRegion="polite"
      entering={reducedMotion ? FadeIn.duration(150) : SlideInDown.duration(220)}
      exiting={FadeOut.duration(150)}
      style={[styles.wrapper, { bottom: dockTop + Spacing.md, left: side, right: side }]}>
      <View style={[styles.toast, { backgroundColor: colors.text }]}>
        <Text variant="label" style={[styles.message, { color: colors.background }]} numberOfLines={2}>
          {toast.message}
        </Text>
        {toast.actionLabel && toast.onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.actionLabel}
            hitSlop={12}
            onPress={() => {
              toast.onAction?.();
              onDismiss();
            }}
            style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <Text variant="label" uppercase style={{ color: colors.primaryTint }}>
              {toast.actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    width: '100%',
    maxWidth: 520,
  },
  message: { flex: 1 },
});
