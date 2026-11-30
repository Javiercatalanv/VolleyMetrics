/**
 * The bridge the macOS app (`desktop/preload.js`) puts on `window`. Undefined
 * on phones and in a plain browser, so every caller keeps a fallback.
 */
export interface DesktopBridge {
  platform: string;
  /** A native alert sheet; resolves with the index of the button chosen. */
  showMessage(options: {
    title: string;
    message?: string;
    buttons: string[];
    cancelId: number;
    defaultId: number;
    destructive?: boolean;
  }): Promise<number>;
  /** The system Save panel. `data` is text, or base64 when `base64` is set. */
  saveFile(options: {
    fileName: string;
    data: string;
    base64?: boolean;
    extension: string;
  }): Promise<'saved' | 'cancelled'>;
  /** The system Open panel; the chosen file as text, or null if cancelled. */
  openTextFile(): Promise<string | null>;
  /** Renders an HTML page to an A4 PDF; base64. */
  printToPdf(html: string): Promise<string>;
  /** A pixel-exact PNG of part of the window (CSS pixels); a data URL. */
  capture(rect: { x: number; y: number; width: number; height: number }): Promise<string>;
  /** Keeps the menu bar in the app's language. */
  setLanguage(language: string): void;
  /** Menu bar commands; returns an unsubscribe. */
  onCommand(listener: (command: string) => void): () => void;
}

export const desktop: DesktopBridge | undefined =
  typeof window !== 'undefined'
    ? (window as unknown as { volleyMetricsDesktop?: DesktopBridge }).volleyMetricsDesktop
    : undefined;
