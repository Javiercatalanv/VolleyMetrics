import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useLiveGuard } from '@/hooks/use-live-guard';
import { useLanguage } from '@/i18n';
import { desktop } from '@/lib/desktop';
import { usePalette } from '@/store/usePalette';

/**
 * Connects the macOS menu bar to the app: its commands navigate (⌘1–5 for the
 * tabs, ⌘K to search, ⌘, for Settings, ⌘[ or Esc to go back) and it follows the app's language.
 * Does nothing on phones or in a browser.
 */
export function useDesktopBridge() {
  const router = useRouter();
  const language = useLanguage();
  // Read through a ref: the guard is rebuilt every render, the listener only once.
  const guard = useLiveGuard();
  const guardLive = useRef(guard);
  useEffect(() => {
    guardLive.current = guard;
  });

  useEffect(() => {
    desktop?.setLanguage(language);
  }, [language]);

  useEffect(() => {
    if (!desktop) return;
    const back = () => {
      if (router.canGoBack()) router.back();
    };
    const unsubscribe = desktop.onCommand((command) => {
      if (command === 'back') back();
      else if (command === 'search') usePalette.getState().show();
      else if (command === 'navigate:/match/live-setup')
        guardLive.current(() => router.push('/match/live-setup'));
      else if (command.startsWith('navigate:')) router.navigate(command.slice(9) as Href);
    });
    const onKey = (event: KeyboardEvent) => {
      // A dialog or the search box closes itself; going back too would leave the page under it.
      if (document.querySelector('[aria-modal="true"]')) return;
      if (event.key === 'Escape' && !event.defaultPrevented) back();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsubscribe();
      window.removeEventListener('keydown', onKey);
    };
  }, [router]);
}
