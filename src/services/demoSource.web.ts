import { DEMOS } from '../content/media';

/** The web app fetches clips only when they're shown, or when you download them for a workout. */
export const MEDIA_PATH = '/media/exercises/';
export const demoSource = (exerciseId: string) => {
  const d = DEMOS[exerciseId];
  return d ? { video: `${MEDIA_PATH}${d.file}.mp4`, poster: `${MEDIA_PATH}${d.file}.jpg` } : null;
};
