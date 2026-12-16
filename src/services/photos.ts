import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Photos are copied into the app's private folder and never added to the camera roll. Only file names are stored. */
const folder = () => new Directory(Paths.document, 'photos');

export const photoUri = (name: string) => (Platform.OS === 'web' || name.includes(':') ? name : new File(folder(), name).uri);

export async function pickPhoto(from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera access is off. You can turn it on in your phone’s settings, or choose a photo instead.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, exif: false };
  const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const { uri } = result.assets[0];
  if (Platform.OS === 'web') return uri;
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = /\.(jpe?g|png|heic|webp)$/i.exec(uri)?.[0].toLowerCase() ?? '.jpg';
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}${ext}`;
  await new File(uri).copy(new File(dir, name));
  return name;
}

export function deletePhotoFile(name: string | null | undefined): void {
  if (!name || Platform.OS === 'web') return;
  const file = new File(folder(), name);
  if (file.exists) file.delete();
}
export function deleteAllPhotos(): void {
  if (Platform.OS !== 'web' && folder().exists) folder().delete();
}

export async function readPhotos(names: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (Platform.OS === 'web') return out;
  for (const name of names) {
    const file = new File(folder(), name);
    if (file.exists) out[name] = await file.base64();
  }
  return out;
}
export function writePhotos(photos: Record<string, string>): void {
  if (Platform.OS === 'web' || !Object.keys(photos).length) return;
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  for (const [name, data] of Object.entries(photos)) {
    const file = new File(dir, name);
    if (!file.exists) file.create();
    file.write(data, { encoding: 'base64' });
  }
}
