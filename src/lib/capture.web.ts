import html2canvas from 'html2canvas';
import type { RefObject } from 'react';
import type { View } from 'react-native';

import { desktop } from '@/lib/desktop';

// The Mac and browser side of `capture.ts`. Both return data URLs, which
// `backup.web.ts` saves. `expo-print` can only open the print dialog on the web,
// and `react-native-view-shot` there ignores the width, so neither is used.

/** A PNG of a view, at least `width` pixels wide; a data URL. */
export async function captureView(ref: RefObject<View | null>, width: number) {
  const element = ref.current as unknown as HTMLElement | null;
  if (!element) throw new Error('Nothing to capture');
  element.scrollIntoView({ block: 'nearest' });
  const rect = element.getBoundingClientRect();
  // Whole on screen: inside the window, and inside every box that scrolls or clips it.
  let inView =
    rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;
  for (let box = element.parentElement; box && inView; box = box.parentElement) {
    if (getComputedStyle(box).overflowY === 'visible') continue;
    const clip = box.getBoundingClientRect();
    inView = rect.top >= clip.top && rect.bottom <= clip.bottom;
  }

  // On the Mac, the window's own pixels: exactly what is on screen. Only good
  // enough when the screen is at least as sharp as asked.
  if (desktop && inView && rect.width * window.devicePixelRatio >= width * 0.66) {
    return desktop.capture({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  }
  const canvas = await html2canvas(element, {
    scale: width / rect.width,
    backgroundColor: null,
    useCORS: true,
  });
  return canvas.toDataURL('image/png');
}

/**
 * An HTML report as an A4 PDF; a data URL. Null in a browser, which can only
 * print it (its print dialog offers "Save as PDF").
 */
export async function printPdf(html: string): Promise<string | null> {
  if (!desktop) {
    const frame = window.open('', '_blank');
    if (!frame) throw new Error('Popup blocked');
    frame.document.write(html);
    frame.document.close();
    frame.focus();
    frame.print();
    return null;
  }
  return `data:application/pdf;base64,${await desktop.printToPdf(html)}`;
}
