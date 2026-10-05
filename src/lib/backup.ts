import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { ClubData } from '@/lib/categories';
import { toBackup } from '@/lib/transfer';

/**
 * A file in the cache under a name people can read. The name goes into a URI,
 * so spaces and accents are encoded there; on disk and in the share sheet it
 * reads exactly as given.
 */
const cacheFile = (fileName: string) =>
  new FileSystem.File(FileSystem.Paths.cache, encodeURIComponent(fileName));

/** Writes club data to a temp JSON file and hands it to the system share sheet. */
export async function shareClubFile(data: ClubData, filename: string): Promise<boolean> {
  const file = cacheFile(filename);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(toBackup(data), null, 2));

  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: filename,
    UTI: 'public.json',
  });
  return true;
}

const SHARE_TYPES = {
  png: { mimeType: 'image/png', UTI: 'public.png' },
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
} as const;

/**
 * Shares a file made elsewhere (a captured image, a printed PDF) under a
 * readable name, so the people who receive it see what it is.
 */
export async function shareAs(uri: string, name: string, type: keyof typeof SHARE_TYPES) {
  const fileName = `${name}.${type}`;
  const named = cacheFile(fileName);
  if (named.exists) named.delete();
  await new FileSystem.File(uri).copy(named);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(named.uri, { ...SHARE_TYPES[type], dialogTitle: fileName });
  return true;
}

export const exportBackup = (data: ClubData) =>
  shareClubFile(data, `VolleyMetrics backup (${new Date().toISOString().slice(0, 10)}).json`);

/** Lets the user pick a shared file; null if they cancelled. */
export async function pickClubFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Chat apps often relabel JSON as plain text or octet-stream; the content is checked instead.
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  return new FileSystem.File(result.assets[0].uri).text();
}
