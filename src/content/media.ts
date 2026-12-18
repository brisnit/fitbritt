/**
 * Exercise demonstrations. Each one is a looping clip of the real movement, checked by hand against the exercise.
 *
 * Source: wger (wger.de), videos by Goulart, licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
 * Changes: trimmed to one repetition, cropped, resized to 640×480 and re-encoded without sound. These edited
 * clips are shared under the same licence. See public/media/LICENSE.md.
 *
 * An exercise that isn't listed here has no demonstration yet. It shows the muscle diagram and form tips instead,
 * clearly labelled. Never map an exercise to a clip of a different movement.
 */
export interface Demo { file: string; alt: string; source: string; sourceUrl: string; author: string; kb: number }
export const LICENSE = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
export const CHANGES = 'Trimmed to one repetition, cropped, resized and re-encoded without sound.';

export const DEMOS: Record<string, Demo> = {
  'incline-press': { file: 'incline-press.d5d71bd3', alt: "A man seated at an incline press machine pushes the handles up and forward, then lowers them under control.", source: "Legend Incline Bench Press", sourceUrl: 'https://wger.de/en/exercise/1773/view/', author: 'Goulart', kb: 102 },
  'supported-row': { file: 'supported-row.e77339cf', alt: "A man seated at a row machine with a chest pad pulls the handles to his sides, then lets his arms reach forward.", source: "Seated Row (Machine)", sourceUrl: 'https://wger.de/en/exercise/1725/view/', author: 'Goulart', kb: 92 },
  'lat-pulldown': { file: 'lat-pulldown.83d20897', alt: "A man seated at a lat pulldown pulls the bar down in front of his head to his upper chest, then lets it rise.", source: "Lat Pull Down (Straight Back)", sourceUrl: 'https://wger.de/en/exercise/355/view/', author: 'Goulart', kb: 98 },
  'shoulder-press': { file: 'shoulder-press.a2a7b198', alt: "A man seated at a shoulder press machine presses the handles overhead, then lowers them to shoulder height.", source: "Shoulder Press, on Machine", sourceUrl: 'https://wger.de/en/exercise/543/view/', author: 'Goulart', kb: 78 },
  'lateral-raise': { file: 'lateral-raise.d2c7598e', alt: "A man seated at a lateral raise machine lifts his arms out to the sides to shoulder height, then lowers them.", source: "Machine Side Lateral Raises", sourceUrl: 'https://wger.de/en/exercise/1744/view/', author: 'Goulart', kb: 83 },
  'cable-curl': { file: 'cable-curl.8e0555df', alt: "A man standing at a low cable curls the handle toward his shoulder, keeping his elbow by his side, then lowers it.", source: "Biceps Curl With Cable", sourceUrl: 'https://wger.de/en/exercise/95/view/', author: 'Goulart', kb: 60 },
  'cable-pressdown': { file: 'cable-pressdown.824ae7a2', alt: "A man standing at a high cable presses a short bar down until his arms are straight, then lets it rise.", source: "Triceps Extensions on Cable With Bar", sourceUrl: 'https://wger.de/en/exercise/660/view/', author: 'Goulart', kb: 116 },
  'leg-curl': { file: 'leg-curl.1ddb60bd', alt: "A man seated at a leg curl machine pulls the ankle pad down and under the seat, then lets his legs straighten.", source: "Leg Curls (sitting)", sourceUrl: 'https://wger.de/en/exercise/366/view/', author: 'Goulart', kb: 79 },
  'leg-press': { file: 'leg-press.b661194e', alt: "A man seated at a leg press pushes the foot plate away until his legs are almost straight, then bends his knees again.", source: "Leg Press", sourceUrl: 'https://wger.de/en/exercise/371/view/', author: 'Goulart', kb: 214 },
  'db-seated-press': { file: 'db-seated-press.9da6f0e1', alt: "A man seated on an upright bench presses two dumbbells overhead, then lowers them to shoulder height.", source: "Shoulder Press, Dumbbells", sourceUrl: 'https://wger.de/en/exercise/567/view/', author: 'Goulart', kb: 108 },
  'db-rdl': { file: 'db-rdl.5dcd3051', alt: "A man holding two dumbbells pushes his hips back with soft knees, lowering the weights along his legs, then stands tall.", source: "Romanian Deadlift", sourceUrl: 'https://wger.de/en/exercise/507/view/', author: 'Goulart', kb: 113 },
  'deadlift': { file: 'deadlift.a0b93fc1', alt: "A man lifts a loaded barbell from the floor to standing with a long back, then lowers it to the floor.", source: "Deadlifts", sourceUrl: 'https://wger.de/en/exercise/184/view/', author: 'Goulart', kb: 192 },
  'sumo-deadlift': { file: 'sumo-deadlift.5baa8fa1', alt: "A man in a wide stance, hands inside his knees, lifts a loaded barbell from the floor to standing, then lowers it.", source: "Sumo Deadlift", sourceUrl: 'https://wger.de/en/exercise/630/view/', author: 'Goulart', kb: 195 },
  'front-squat': { file: 'front-squat.f6b2008a', alt: "A man in a rack with a barbell across the front of his shoulders squats down and stands back up.", source: "Front Squats", sourceUrl: 'https://wger.de/en/exercise/257/view/', author: 'Goulart', kb: 72 },
  'back-squat': { file: 'back-squat.55f3233f', alt: "A man in a rack with a barbell across his upper back squats down and stands back up.", source: "Squats", sourceUrl: 'https://wger.de/en/exercise/615/view/', author: 'Goulart', kb: 108 },
};

/** Why there's no clip, for the inventory. Most have no openly licensed footage of the exact movement. */
export const NO_CLIP_REASON = 'No openly licensed demonstration of this exact movement was found.';
export const SKIPPED: Record<string, string> = {
  'chest-press': 'The only licensed clip shows a lying press, not a seated one.',
  'seated-row': 'The licensed clips have a moving camera or don’t show the pull clearly.',
  'hip-abduction': 'The licensed clips are filmed side-on, which hides the movement.',
  'hip-adduction': 'The licensed clip is filmed side-on, which hides the movement.',
  'bb-rdl': 'The licensed “Romanian deadlift” clips use dumbbells, so they’re used for the dumbbell version instead.',
};
