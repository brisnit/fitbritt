import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { createBackup, parseBackup, photoNames, restoreBackup } from '../data/backup';
import type { Snapshot, Store } from '../data/store';
import { toKey } from '../domain/dates';
import { readPhotos, writePhotos } from './photos';

/** Backups aren't encrypted, so no copy stays behind in the app's cache. */
export function clearExports(): void {
  for (const f of Paths.cache.list()) if (f instanceof File && f.name.startsWith('fitbritt-backup-')) f.delete();
}

/** Returns true once the file has been handed over, or false if the person backed out. Phones don't say which. */
export async function exportBackup(s: Snapshot, includePhotos: boolean): Promise<boolean> {
  const json = JSON.stringify(createBackup(s, includePhotos ? await readPhotos(photoNames(s)) : {}));
  const name = `fitbritt-backup-${toKey(new Date())}.json`;
  clearExports();
  const file = new File(Paths.cache, name);
  file.create();
  file.write(json);
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your FitBritt backup' });
  } finally {
    // Android can return while the other app is still reading, so there the copy goes at the next launch.
    if (Platform.OS === 'ios') clearExports();
  }
  return true;
}

/** Returns false when the user backs out of the file picker. */
export async function importBackup(store: Store): Promise<boolean> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json'], copyToCacheDirectory: true });
  if (result.canceled) return false;
  const { uri } = result.assets[0];
  const text = await new File(uri).text();
  const backup = parseBackup(text);
  await restoreBackup(store, backup);
  await writePhotos(backup.photos);
  const copy = new File(uri);
  if (copy.exists) copy.delete();
  return true;
}

export async function shareText(message: string): Promise<'shared' | 'copied'> {
  await Share.share({ message });
  return 'shared';
}

/** Hands a JSON file to the share sheet, then removes the copy. */
export async function saveJson(name: string, data: unknown): Promise<void> {
  const file = new File(Paths.cache, name.startsWith('fitbritt-backup-') ? name : `fitbritt-backup-${name}`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(data, null, 2));
  try { await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' }); } finally { if (Platform.OS === 'ios') clearExports(); }
}
