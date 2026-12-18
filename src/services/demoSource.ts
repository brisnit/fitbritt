import { DEMOS } from '../content/media';

/** The phone apps carry every clip inside the app, so demonstrations always work offline. */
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
};
export const demoSource = (exerciseId: string) => (DEMOS[exerciseId] ? FILES[exerciseId] ?? null : null);
