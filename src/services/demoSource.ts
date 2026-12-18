import type { ImageSourcePropType } from 'react-native';
import { DEMOS, STILLS } from '../content/media';

/** The phone apps carry every clip and drawing inside the app, so demonstrations always work offline. */
const FILES: Record<string, { video: number; poster: number }> = {
  'incline-press': { video: require('../../public/media/exercises/incline-press.d5d71bd3.mp4'), poster: require('../../public/media/exercises/incline-press.d5d71bd3.jpg') },
  'supported-row': { video: require('../../public/media/exercises/supported-row.e77339cf.mp4'), poster: require('../../public/media/exercises/supported-row.e77339cf.jpg') },
  'lat-pulldown': { video: require('../../public/media/exercises/lat-pulldown.83d20897.mp4'), poster: require('../../public/media/exercises/lat-pulldown.83d20897.jpg') },
  'shoulder-press': { video: require('../../public/media/exercises/shoulder-press.a2a7b198.mp4'), poster: require('../../public/media/exercises/shoulder-press.a2a7b198.jpg') },
  'lateral-raise': { video: require('../../public/media/exercises/lateral-raise.d2c7598e.mp4'), poster: require('../../public/media/exercises/lateral-raise.d2c7598e.jpg') },
  'cable-curl': { video: require('../../public/media/exercises/cable-curl.8e0555df.mp4'), poster: require('../../public/media/exercises/cable-curl.8e0555df.jpg') },
  'cable-pressdown': { video: require('../../public/media/exercises/cable-pressdown.824ae7a2.mp4'), poster: require('../../public/media/exercises/cable-pressdown.824ae7a2.jpg') },
  'leg-curl': { video: require('../../public/media/exercises/leg-curl.1ddb60bd.mp4'), poster: require('../../public/media/exercises/leg-curl.1ddb60bd.jpg') },
  'leg-press': { video: require('../../public/media/exercises/leg-press.b661194e.mp4'), poster: require('../../public/media/exercises/leg-press.b661194e.jpg') },
  'db-seated-press': { video: require('../../public/media/exercises/db-seated-press.9da6f0e1.mp4'), poster: require('../../public/media/exercises/db-seated-press.9da6f0e1.jpg') },
  'db-rdl': { video: require('../../public/media/exercises/db-rdl.5dcd3051.mp4'), poster: require('../../public/media/exercises/db-rdl.5dcd3051.jpg') },
  'deadlift': { video: require('../../public/media/exercises/deadlift.a0b93fc1.mp4'), poster: require('../../public/media/exercises/deadlift.a0b93fc1.jpg') },
  'sumo-deadlift': { video: require('../../public/media/exercises/sumo-deadlift.5baa8fa1.mp4'), poster: require('../../public/media/exercises/sumo-deadlift.5baa8fa1.jpg') },
  'front-squat': { video: require('../../public/media/exercises/front-squat.f6b2008a.mp4'), poster: require('../../public/media/exercises/front-squat.f6b2008a.jpg') },
  'back-squat': { video: require('../../public/media/exercises/back-squat.55f3233f.mp4'), poster: require('../../public/media/exercises/back-squat.55f3233f.jpg') },
  'kb-standing-press': { video: require('../../public/media/exercises/kb-standing-press.54b66633.mp4'), poster: require('../../public/media/exercises/kb-standing-press.54b66633.jpg') },
  'kb-floor-press': { video: require('../../public/media/exercises/kb-floor-press.8449bfce.mp4'), poster: require('../../public/media/exercises/kb-floor-press.8449bfce.jpg') },
  'kb-suitcase-carry': { video: require('../../public/media/exercises/kb-suitcase-carry.d8d8c759.mp4'), poster: require('../../public/media/exercises/kb-suitcase-carry.d8d8c759.jpg') },
  'kb-goblet-squat': { video: require('../../public/media/exercises/kb-goblet-squat.d14047f5.mp4'), poster: require('../../public/media/exercises/kb-goblet-squat.d14047f5.jpg') },
  'kb-clean': { video: require('../../public/media/exercises/kb-clean.368c651a.mp4'), poster: require('../../public/media/exercises/kb-clean.368c651a.jpg') },
  'kb-swing': { video: require('../../public/media/exercises/kb-swing.4160399e.mp4'), poster: require('../../public/media/exercises/kb-swing.4160399e.jpg') },
  'kb-swing-one-hand': { video: require('../../public/media/exercises/kb-swing-one-hand.d49daf4b.mp4'), poster: require('../../public/media/exercises/kb-swing-one-hand.d49daf4b.jpg') },
};
const DRAWINGS: Record<string, { start: number; finish: number }> = {
  'chest-press': { start: require('../../public/media/exercises/chest-press-start.285bf61f.png'), finish: require('../../public/media/exercises/chest-press-finish.6ffe1fd5.png') },
  'seated-row': { start: require('../../public/media/exercises/seated-row-start.adb70dbf.png'), finish: require('../../public/media/exercises/seated-row-finish.b1a49a46.png') },
  'bicep-curl': { start: require('../../public/media/exercises/bicep-curl-start.ad68d6a6.png'), finish: require('../../public/media/exercises/bicep-curl-finish.295b9993.png') },
  'tricep-extension': { start: require('../../public/media/exercises/tricep-extension-start.ac2df4bc.png'), finish: require('../../public/media/exercises/tricep-extension-finish.b62efb68.png') },
  'leg-extension': { start: require('../../public/media/exercises/leg-extension-start.85b630ff.png'), finish: require('../../public/media/exercises/leg-extension-finish.e67757a4.png') },
  'hip-abduction': { start: require('../../public/media/exercises/hip-abduction-start.e220bb6b.png'), finish: require('../../public/media/exercises/hip-abduction-finish.b4389426.png') },
  'hip-adduction': { start: require('../../public/media/exercises/hip-adduction-start.db16fe09.png'), finish: require('../../public/media/exercises/hip-adduction-finish.9ebef261.png') },
  'db-deadlift': { start: require('../../public/media/exercises/db-deadlift-start.b9ff4b21.png'), finish: require('../../public/media/exercises/db-deadlift-finish.f00a683a.png') },
  'glute-bridge': { start: require('../../public/media/exercises/glute-bridge-start.9e718572.png'), finish: require('../../public/media/exercises/glute-bridge-finish.75736dfe.png') },
  'pec-deck': { start: require('../../public/media/exercises/pec-deck-start.5791363e.png'), finish: require('../../public/media/exercises/pec-deck-finish.4502636f.png') },
};
export const demoSource = (exerciseId: string) => (DEMOS[exerciseId] ? FILES[exerciseId] ?? null : null);
export const stillsSource = (exerciseId: string): { start: ImageSourcePropType; finish: ImageSourcePropType } | null =>
  (STILLS[exerciseId] ? DRAWINGS[exerciseId] ?? null : null);
