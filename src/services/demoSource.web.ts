import type { ImageSourcePropType } from 'react-native';
import { DEMOS, STILLS } from '../content/media';

/** The web app fetches clips and drawings only when they're shown, or when you download them for a workout. */
export const MEDIA_PATH = '/media/exercises/';
export const demoSource = (exerciseId: string) => {
  const d = DEMOS[exerciseId];
  return d ? { video: `${MEDIA_PATH}${d.file}.mp4`, poster: `${MEDIA_PATH}${d.file}.jpg` } : null;
};
export const stillsSource = (exerciseId: string): { start: ImageSourcePropType; finish: ImageSourcePropType } | null => {
  const d = STILLS[exerciseId];
  return d ? { start: { uri: `${MEDIA_PATH}${d.start}.png` }, finish: { uri: `${MEDIA_PATH}${d.finish}.png` } } : null;
};
/** Every file one exercise's demonstration needs, for saving it offline. */
export const mediaPaths = (exerciseId: string) => {
  const v = demoSource(exerciseId);
  if (v) return [v.video, v.poster];
  const d = STILLS[exerciseId];
  return d ? [`${MEDIA_PATH}${d.start}.png`, `${MEDIA_PATH}${d.finish}.png`] : [];
};
