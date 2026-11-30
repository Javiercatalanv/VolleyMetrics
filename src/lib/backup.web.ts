import { desktop } from '@/lib/desktop';
import { toBackup, type ClubFile } from '@/lib/transfer';

// The Mac and browser side of `backup.ts`. There is no share sheet here, so
// "share" saves the file where the user chooses: the Save panel on the Mac, a
// download in a browser. Cancelling the panel is not an error.

const MIME = { json: 'application/json', png: 'image/png', pdf: 'application/pdf' } as const;

async function save(fileName: string, extension: keyof typeof MIME, data: string, base64: boolean) {
  if (desktop) {
    await desktop.saveFile({ fileName, data, base64, extension });
    return true;
  }
  const blob = base64
    ? new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: MIME[extension] })
    : new Blob([data], { type: MIME[extension] });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function shareClubFile(data: ClubFile, filename: string): Promise<boolean> {
  return save(filename, 'json', JSON.stringify(toBackup(data), null, 2), false);
}

/** `uri` is the data URL `capture.web.ts` produced. */
export function shareAs(uri: string, name: string, type: 'png' | 'pdf') {
  return save(`${name}.${type}`, type, uri.slice(uri.indexOf(',') + 1), true);
}

export const exportBackup = (data: ClubFile) =>
  shareClubFile(data, `VolleyMetrics backup (${new Date().toISOString().slice(0, 10)}).json`);

/** Lets the user pick a shared file; null if they cancelled. */
export function pickClubFile(): Promise<string | null> {
  if (desktop) return desktop.openTextFile();
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Chat apps often relabel JSON as plain text or octet-stream; the content is checked instead.
    input.accept = '*/*';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) resolve(null);
      else file.text().then(resolve, reject);
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
