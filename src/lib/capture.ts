import * as Print from 'expo-print';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** A PNG of a view, `width` pixels wide; a file URI for `shareAs`. */
export const captureView = (ref: RefObject<View | null>, width: number) =>
  captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width });

/** An HTML report printed to an A4 PDF; a file URI for `shareAs`. */
export async function printPdf(html: string): Promise<string | null> {
  // A4 in points.
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  return uri;
}
