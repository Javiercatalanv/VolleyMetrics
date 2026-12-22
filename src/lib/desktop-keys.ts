import { desktop } from '@/lib/desktop';

const MAC =
  desktop?.platform === 'darwin' ||
  (!desktop && typeof navigator !== 'undefined' && /Mac/.test(navigator.userAgent ?? ''));

/** A shortcut as this computer writes it: ⌘K on a Mac, Ctrl K on Windows. */
export const shortcut = (key: string) => (MAC ? `⌘${key}` : `Ctrl ${key}`);

/** Menu shortcuts (⌘1–5, ⌘N…) only exist in the app: a browser keeps them for itself. */
export const menuShortcut = (key: string) => (desktop ? shortcut(key) : undefined);
