import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** Photos are copied into the app's private folder and never added to the camera roll. Only file names are stored. */
const folder = () => new Directory(Paths.document, 'photos');

/** A picture the Image component can show. The web app has to read it first, so there it starts as null. */
export const usePhotoUri = (name: string): string | null => new File(folder(), name).uri;

export async function pickPhoto(from: 'camera' | 'library'): Promise<string | null> {
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera access is off. You can turn it on in your phone’s settings, or choose a photo instead.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, exif: false };
  const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const { uri } = result.assets[0];
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = /\.(jpe?g|png|heic|webp)$/i.exec(uri)?.[0].toLowerCase() ?? '.jpg';
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}${ext}`;
  await new File(uri).copy(new File(dir, name));
  return name;
}

export async function deletePhotoFile(name: string | null | undefined): Promise<void> {
  if (!name) return;
  const file = new File(folder(), name);
  if (file.exists) file.delete();
}
export async function deleteAllPhotos(): Promise<void> {
  if (folder().exists) folder().delete();
}

export async function readPhotos(names: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const name of names) {
    const file = new File(folder(), name);
    if (file.exists) out[name] = await file.base64();
  }
  return out;
}
export async function writePhotos(photos: Record<string, string>): Promise<void> {
  if (!Object.keys(photos).length) return;
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  for (const [name, data] of Object.entries(photos)) {
    const file = new File(dir, name);
    if (!file.exists) file.create();
    file.write(data, { encoding: 'base64' });
  }
}
