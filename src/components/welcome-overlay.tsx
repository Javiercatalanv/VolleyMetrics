import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';
import { Image, Platform, Pressable, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { IntroSound } from '@/constants/sounds';
import { FontSize, Fonts, Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { Text } from './ui/text';

/** Entrance beats, in ms. The court settles first, then the mark, then the name. */
const BEAT = { ball: 200, brand: 520, rule: 760 };
const HOLD = 2200;
const EXIT = 300;

/** Reduced motion: no travel, no spring — a plain fade, and off screen sooner. */
const REDUCED = { in: 200, hold: 1100, exit: 200 };

/**
 * Brand opening shown once per cold start. It covers the app from the very first
 * frame, so the handoff from the native splash has no gap, and it is tappable to
 * skip — an intro that cannot be dismissed is an intro that gets resented.
 */
export function WelcomeOverlay({ onFinish }: { onFinish: () => void }) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const { t } = useTranslation();

  // Same in both themes: the opening is a brand moment, not a themed screen.
  // It starts on black like the native splash, so the handoff is invisible, then
  // the court develops out of it.
  const background = '#000000';
  const onBackground = '#FFFFFF';

  const overlay = useSharedValue(1);
  const court = useSharedValue(reducedMotion ? 1 : 0);
  const ball = useSharedValue(reducedMotion ? 1 : 0);
  const brand = useSharedValue(reducedMotion ? 1 : 0);
  const rule = useSharedValue(reducedMotion ? 1 : 0);

  const finished = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = useRef<AudioPlayer | null>(null);

  const stopSound = useCallback(() => {
    try {
      player.current?.pause();
      player.current?.remove();
    } catch {
      // Already released; nothing left to stop.
    }
    player.current = null;
  }, []);

  // Shared values are stable handles, so they are read through get()/set() and
  // kept out of dependency arrays rather than treated as reactive state.
  const finish = useCallback(() => {
    // Both the timer and a tap can land here; only the first one counts.
    if (finished.current) return;
    finished.current = true;
    if (timer.current) clearTimeout(timer.current);
    // A tap to skip cuts the sound too, rather than letting it ring over the app.
    stopSound();

    for (const value of [court, ball, brand, rule]) cancelAnimation(value);

    overlay.set(
      withTiming(0, { duration: reducedMotion ? REDUCED.exit : EXIT }, (done) => {
        if (done) runOnJS(onFinish)();
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, onFinish, stopSound]);

  useEffect(() => {
    // Plays once, with the animation. Audio follows the phone's silent switch by
    // default, and a missing or undecodable file must never block the intro.
    // The Mac and web stay silent: opening an audio output there can make macOS
    // ask for the microphone, which the app never uses.
    if (Platform.OS !== 'web') {
      try {
        player.current = createAudioPlayer(IntroSound);
        player.current.play();
      } catch {
        player.current = null;
      }
    }

    if (reducedMotion) {
      for (const value of [court, ball, brand, rule]) {
        value.set(withTiming(1, { duration: REDUCED.in }));
      }
      timer.current = setTimeout(finish, REDUCED.hold);
    } else {
      court.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
      ball.set(
        withDelay(BEAT.ball, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) })),
      );
      brand.set(
        withDelay(BEAT.brand, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) })),
      );
      rule.set(
        withDelay(BEAT.rule, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })),
      );
      timer.current = setTimeout(finish, HOLD);
    }

    return () => {
      if (timer.current) clearTimeout(timer.current);
      stopSound();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish, reducedMotion]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.get() }));

  // A slow settle from slightly zoomed in, like a camera easing onto the court.
  const courtStyle = useAnimatedStyle(() => ({
    opacity: court.get(),
    transform: reducedMotion ? [] : [{ scale: 1.08 - court.get() * 0.08 }],
  }));

  const ballStyle = useAnimatedStyle(() => ({
    opacity: ball.get(),
    transform: reducedMotion ? [] : [{ scale: 0.92 + ball.get() * 0.08 }],
  }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brand.get(),
    transform: reducedMotion ? [] : [{ translateY: (1 - brand.get()) * 10 }],
  }));

  const ruleStyle = useAnimatedStyle(() => ({
    opacity: rule.get(),
    transform: [{ scaleX: rule.get() }],
  }));

  return (
    <Animated.View
      style={[styles.overlay, { backgroundColor: background }, overlayStyle]}
      // Announced as one phrase instead of three drifting fragments.
      accessible
      accessibilityRole="alert"
      accessibilityLabel={t('welcome.a11y')}
      accessibilityViewIsModal>
      <Animated.Image
        source={require('@/assets/images/court.jpg')}
        style={[styles.court, courtStyle]}
        resizeMode="cover"
        accessible={false}
      />
      {/* Pulls the court down to a low exposure so the mark and name carry. */}
      <Animated.View pointerEvents="none" style={[styles.scrim, courtStyle]} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('welcome.skip')}
        onPress={finish}
        style={styles.tapTarget}>
        <Animated.View style={ballStyle}>
          {/* Swap assets/images/ball-mark.png to change this mark — no code change. */}
          <Image
            source={require('@/assets/images/ball-mark.png')}
            style={styles.ball}
            resizeMode="contain"
            // Decorative: the overlay already announces "Welcome to VolleyMetrics".
            accessible={false}
          />
        </Animated.View>

        <Animated.View style={brandStyle}>
          <Text style={[styles.brand, { color: onBackground }]}>VolleyMetrics</Text>
        </Animated.View>

        <Animated.View style={[styles.rule, { backgroundColor: colors.primary }, ruleStyle]} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    // Above the navigator and its headers.
    zIndex: 1000,
    elevation: 1000,
  },
  court: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  tapTarget: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  ball: { width: 104, height: 104 },
  brand: {
    fontFamily: Fonts.display,
    fontSize: FontSize.display + 8,
    lineHeight: FontSize.display + 12,
    letterSpacing: Platform.select({ ios: 2, default: 1.5 }),
    marginTop: Spacing.lg,
  },
  rule: {
    height: 3,
    width: 48,
    borderRadius: 2,
    marginTop: Spacing.md,
    transformOrigin: 'center',
  },
});
