import { Tabs } from 'expo-router';

import { Dock } from '@/components/dock';
import { useDesktop } from '@/constants/layout';
import { useTranslation } from '@/i18n';

/**
 * Five top-level destinations, the bottom-nav limit, drawn by the floating
 * `Dock`. The dock sets its own left-to-right order (Home in the middle); the
 * order here only decides the initial route, which stays Home.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  // On a computer the sidebar does the dock's job.
  const desktop = useDesktop();

  return (
    <Tabs tabBar={(props) => (desktop ? null : <Dock {...props} />)} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home') }} />
      <Tabs.Screen name="matches" options={{ title: t('tab.matches') }} />
      <Tabs.Screen name="team" options={{ title: t('tab.team') }} />
      <Tabs.Screen name="stats" options={{ title: t('tab.stats') }} />
      <Tabs.Screen name="videos" options={{ title: t('tab.videos') }} />
    </Tabs>
  );
}
