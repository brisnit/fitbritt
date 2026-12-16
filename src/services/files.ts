import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { createBackup, parseBackup, restoreBackup } from '../data/backup';
import type { Snapshot, Store } from '../data/store';
import { toKey } from '../domain/dates';
import { readPhotos, writePhotos } from './photos';

const photoNames = (s: Snapshot) => [
  ...s.photos.map((p) => p.file), ...s.machines.map((m) => m.photo), ...s.meals.map((m) => m.data.photo),
].filter((n): n is string => !!n);

/** Backups aren't encrypted, so no copy stays behind in the app's cache. */
export function clearExports(): void {
  if (Platform.OS === 'web') return;
  for (const f of Paths.cache.list()) if (f instanceof File && f.name.startsWith('fitbritt-backup-')) f.delete();
}

export async function exportBackup(s: Snapshot, includePhotos: boolean): Promise<void> {
  const json = JSON.stringify(createBackup(s, includePhotos ? await readPhotos(photoNames(s)) : {}));
  const name = `fitbritt-backup-${toKey(new Date())}.json`;
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = name;
    link.click();
    return;
  }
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
}

/** Returns false when the user backs out of the file picker. */
export async function importBackup(store: Store): Promise<boolean> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json'], copyToCacheDirectory: true });
  if (result.canceled) return false;
  const { uri } = result.assets[0];
  const text = Platform.OS === 'web' ? await (await fetch(uri)).text() : await new File(uri).text();
  const backup = parseBackup(text);
  await restoreBackup(store, backup);
  writePhotos(backup.photos);
  if (Platform.OS !== 'web') { const copy = new File(uri); if (copy.exists) copy.delete(); }
  return true;
}

export async function shareText(message: string): Promise<void> {
  if (Platform.OS === 'web') { await navigator.clipboard.writeText(message); return; }
  await Share.share({ message });
}
