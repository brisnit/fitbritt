import * as ImagePicker from 'expo-image-picker';

/** A square profile picture from the photo library. EXIF (including location) is not requested. */
export async function pickAvatar(): Promise<Blob | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7, exif: false });
  if (picked.canceled || !picked.assets[0]) return null;
  return (await fetch(picked.assets[0].uri)).blob();
}
