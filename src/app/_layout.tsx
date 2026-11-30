// Per-weight subpaths: importing the package root would bundle all 18 weights.
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CreditFooter } from '@/components/desktop/credit-footer';
import { Sidebar } from '@/components/desktop/sidebar';
import { ToastProvider } from '@/components/ui/toast';
import { WelcomeOverlay } from '@/components/welcome-overlay';
import { useDesktop } from '@/constants/layout';
import { Colors, Fonts } from '@/constants/theme';
import { useDesktopBridge } from '@/hooks/use-desktop';
import { useScheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { useSettingsStore } from '@/store/useSettingsStore';
import { useTeamStore } from '@/store/useTeamStore';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
  });

  // Hold the splash until the saved roster and settings are back from storage,
  // so the first frame never shows an empty state that is about to be replaced.
  const settingsReady = useSettingsStore((s) => s.hydrated);
  const teamReady = useTeamStore((s) => s.hydrated);

  // If a font fails to download, start anyway on the system face rather than
  // leaving the user on a blank screen with nothing to act on.
  const ready = (fontsLoaded || !!fontError) && settingsReady && teamReady;

  // Storage is normally back in milliseconds, but a wedged read must not strand
  // the app behind the splash forever.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready || timedOut) SplashScreen.hideAsync();
  }, [ready, timedOut]);

  if (!ready && !timedOut) return null;

  return (
    // Swipeable rows (e.g. swipe-to-delete on Matches) need a gesture root above them.
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigator() {
  const scheme = useScheme();
  const { t } = useTranslation();
  const colors = Colors[scheme];
  const desktop = useDesktop();
  useDesktopBridge();

  // Cold start only: this layout mounts once, so tab changes never replay it.
  const [showWelcome, setShowWelcome] = useState(true);

  const navTheme = {
    ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(scheme === 'dark' ? DarkTheme : DefaultTheme).colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ToastProvider>
        {/* On a computer the sidebar frames every page and the footer runs under both. */}
        <View style={styles.root}>
          <View style={[styles.root, desktop && styles.row]}>
            {desktop ? <Sidebar /> : null}
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerTitleStyle: { fontFamily: Fonts.display, fontSize: 20 },
                headerTintColor: colors.primaryTint,
                headerShadowVisible: false,
                contentStyle: { backgroundColor: colors.background },
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="match/[id]" options={{ title: '' }} />
              <Stack.Screen name="match/live" options={{ title: t('live.title') }} />
              <Stack.Screen name="match/rotation" options={{ title: t('rotation.view') }} />
              <Stack.Screen
                name="match/rotation-setup"
                options={{ presentation: 'modal', title: t('rotation.setup') }}
              />
              <Stack.Screen
                name="match/share"
                options={{ presentation: 'modal', title: t('share.title') }}
              />
              <Stack.Screen
                name="match/sanction"
                options={{ presentation: 'modal', title: t('sanctions.button') }}
              />
              <Stack.Screen
                name="match/substitution"
                options={{ presentation: 'modal', title: t('subs.used') }}
              />
              <Stack.Screen
                name="match/live-setup"
                options={{ presentation: 'modal', title: t('live.setup') }}
              />
              <Stack.Screen
                name="match/edit"
                options={{ presentation: 'modal', title: t('matches.new') }}
              />
              <Stack.Screen name="player/[id]" options={{ title: '' }} />
              <Stack.Screen
                name="player/edit"
                options={{ presentation: 'modal', title: t('team.new') }}
              />
              <Stack.Screen
                name="player/measure"
                options={{ presentation: 'modal', title: t('physical.new') }}
              />
              <Stack.Screen
                name="category/edit"
                options={{ presentation: 'modal', title: t('categories.new') }}
              />
              <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
            </Stack>
          </View>
          {desktop ? <CreditFooter /> : null}
        </View>
        {/* Rendered last so it paints over the navigator, then unmounts itself. */}
        {showWelcome ? <WelcomeOverlay onFinish={() => setShowWelcome(false)} /> : null}
      </ToastProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row' },
});
