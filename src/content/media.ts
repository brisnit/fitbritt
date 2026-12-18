/**
 * Exercise demonstrations, each checked by hand against the exercise it's shown for.
 *
 * Two kinds:
 * - DEMOS: a looping video of one full repetition.
 * - STILLS: two line drawings, the start and the finish position, shown side by side.
 *
 * Every file is openly licensed and credited on screen, with a link to the original. See public/media/LICENSE.md.
 * An exercise that's in neither list has no demonstration yet. It shows the muscle diagram and form tips instead,
 * clearly labelled. Never map an exercise to a demonstration of a different movement.
 */
export type LicenseName = 'CC BY-SA 4.0' | 'CC BY-SA 3.0';
export const LICENSES: Record<LicenseName, string> = {
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
};
interface Credit { source: string; sourceUrl: string; author: string; site: 'wger' | 'Wikimedia Commons' | 'Everkinetic'; license: LicenseName; kb: number }
export interface Demo extends Credit { file: string; alt: string }
export interface Stills extends Credit { start: string; finish: string; startAlt: string; finishAlt: string }
export const CHANGES = 'Trimmed to one repetition, cropped, resized and re-encoded without sound.';
export const STILL_CHANGES = 'Recoloured as light lines on a dark background, trimmed and placed on a square canvas.';

const wger = (source: string, id: number, kb: number) => ({ source, sourceUrl: `https://wger.de/en/exercise/${id}/view/`, author: 'Goulart', site: 'wger' as const, license: 'CC BY-SA 4.0' as const, kb });
const commons = (file: string, kb: number) => ({ source: file.replace(/_/g, ' '), sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}.webm`, author: 'Taco fleur', site: 'Wikimedia Commons' as const, license: 'CC BY-SA 4.0' as const, kb });
const EK_URL = 'https://github.com/everkinetic/data';
const ek = (source: string, kb: number) => ({ source, sourceUrl: EK_URL, author: 'Everkinetic', site: 'Everkinetic' as const, license: 'CC BY-SA 4.0' as const, kb });

export const DEMOS: Record<string, Demo> = {
  'incline-press': { file: 'incline-press.d5d71bd3', alt: "A man seated at an incline press machine pushes the handles up and forward, then lowers them under control.", ...wger("Legend Incline Bench Press", 1773, 102) },
  'supported-row': { file: 'supported-row.e77339cf', alt: "A man seated at a row machine with a chest pad pulls the handles to his sides, then lets his arms reach forward.", ...wger("Seated Row (Machine)", 1725, 92) },
  'lat-pulldown': { file: 'lat-pulldown.83d20897', alt: "A man seated at a lat pulldown pulls the bar down in front of his head to his upper chest, then lets it rise.", ...wger("Lat Pull Down (Straight Back)", 355, 98) },
  'shoulder-press': { file: 'shoulder-press.a2a7b198', alt: "A man seated at a shoulder press machine presses the handles overhead, then lowers them to shoulder height.", ...wger("Shoulder Press, on Machine", 543, 78) },
  'lateral-raise': { file: 'lateral-raise.d2c7598e', alt: "A man seated at a lateral raise machine lifts his arms out to the sides to shoulder height, then lowers them.", ...wger("Machine Side Lateral Raises", 1744, 83) },
  'cable-curl': { file: 'cable-curl.8e0555df', alt: "A man standing at a low cable curls the handle toward his shoulder, keeping his elbow by his side, then lowers it.", ...wger("Biceps Curl With Cable", 95, 60) },
  'cable-pressdown': { file: 'cable-pressdown.824ae7a2', alt: "A man standing at a high cable presses a short bar down until his arms are straight, then lets it rise.", ...wger("Triceps Extensions on Cable With Bar", 660, 116) },
  'leg-curl': { file: 'leg-curl.1ddb60bd', alt: "A man seated at a leg curl machine pulls the ankle pad down and under the seat, then lets his legs straighten.", ...wger("Leg Curls (sitting)", 366, 79) },
  'leg-press': { file: 'leg-press.b661194e', alt: "A man seated at a leg press pushes the foot plate away until his legs are almost straight, then bends his knees again.", ...wger("Leg Press", 371, 214) },
  'db-seated-press': { file: 'db-seated-press.9da6f0e1', alt: "A man seated on an upright bench presses two dumbbells overhead, then lowers them to shoulder height.", ...wger("Shoulder Press, Dumbbells", 567, 108) },
  'db-rdl': { file: 'db-rdl.5dcd3051', alt: "A man holding two dumbbells pushes his hips back with soft knees, lowering the weights along his legs, then stands tall.", ...wger("Romanian Deadlift", 507, 113) },
  'deadlift': { file: 'deadlift.a0b93fc1', alt: "A man lifts a loaded barbell from the floor to standing with a long back, then lowers it to the floor.", ...wger("Deadlifts", 184, 192) },
  'sumo-deadlift': { file: 'sumo-deadlift.5baa8fa1', alt: "A man in a wide stance, hands inside his knees, lifts a loaded barbell from the floor to standing, then lowers it.", ...wger("Sumo Deadlift", 630, 195) },
  'front-squat': { file: 'front-squat.f6b2008a', alt: "A man in a rack with a barbell across the front of his shoulders squats down and stands back up.", ...wger("Front Squats", 257, 72) },
  'back-squat': { file: 'back-squat.55f3233f', alt: "A man in a rack with a barbell across his upper back squats down and stands back up.", ...wger("Squats", 615, 108) },
  'kb-standing-press': { file: 'kb-standing-press.54b66633', alt: 'Seen from the side against the sky, a man presses two kettlebells from his shoulders to straight overhead, then lowers them back to his shoulders.', ...commons('Double_Kettlebell_Strict_Press_(side_view)', 37) },
  'kb-floor-press': { file: 'kb-floor-press.8449bfce', alt: 'A man lying on his back with his knees bent presses a kettlebell straight up over his shoulder, lowers it until his upper arm rests on the ground, then presses again.', ...commons('Kettlebell_Chest_Press', 158) },
  'kb-suitcase-carry': { file: 'kb-suitcase-carry.d8d8c759', alt: 'A man walks toward the camera holding one kettlebell at his side, shoulders level, then bends his knees to set it down.', ...commons('Kettlebell_Farmer_Walks', 131) },
  'kb-goblet-squat': { file: 'kb-goblet-squat.d14047f5', alt: 'On a beach, a man holding a kettlebell against his chest squats down between his heels, pauses, then stands back up.', ...commons('Kettlebell_Goblet_Squat', 154) },
  'kb-clean': { file: 'kb-clean.368c651a', alt: 'A man hikes one kettlebell back between his legs, drives his hips forward to bring it up close to his body into the rack at his shoulder, then lets it drop back into the hinge.', ...commons('Kettlebell_Single_Arm_Swing,_Switch,_and_Clean', 69) },
  'kb-swing': { file: 'kb-swing.4160399e', alt: 'Seen from the side, a man holding one kettlebell in both hands hinges at the hips to hike it back, then stands up fast so it floats to chest height.', ...commons('Kettlebell_Swing_Hip_Hinge_Style', 78) },
  'kb-swing-one-hand': { file: 'kb-swing-one-hand.d49daf4b', alt: 'A man swings one kettlebell in one hand, hinging to hike it back between his legs, then standing up so it floats to chest height on a straight arm.', ...commons('Single_Arm_Kettlebell_Swing', 227) },
};

/** Start and finish drawings: a fixed pair of positions, never a morph between them. */
export const STILLS: Record<string, Stills> = {
  'chest-press': { start: 'chest-press-start.285bf61f', finish: 'chest-press-finish.6ffe1fd5', startAlt: 'Start: seated at a chest press machine with the handles beside the chest.', finishAlt: 'Finish: arms pressed straight out in front, elbows almost straight.', ...ek('Chest press machine (0066)', 70) },
  'seated-row': { start: 'seated-row-start.adb70dbf', finish: 'seated-row-finish.b1a49a46', startAlt: 'Start: seated at a low cable with feet on the platform, arms reaching forward to the handle.', finishAlt: 'Finish: sitting tall with the handle pulled to the stomach, elbows back.', ...ek('Seated cable row (0025)', 49) },
  'bicep-curl': { start: 'bicep-curl-start.ad68d6a6', finish: 'bicep-curl-finish.295b9993', startAlt: 'Start: seated at a curl machine, upper arms on the pad, arms almost straight.', finishAlt: 'Finish: handles curled up toward the shoulders, upper arms still on the pad.', ...ek('Machine bicep curl (0253)', 82) },
  'tricep-extension': { start: 'tricep-extension-start.ac2df4bc', finish: 'tricep-extension-finish.b62efb68', startAlt: 'Start: seated at a tricep machine, upper arms on the pad, elbows bent with the hands near the shoulders.', finishAlt: 'Finish: elbows straightened, pushing the handles forward and down.', ...ek('Machine tricep extension (0210)', 64) },
  'leg-extension': { start: 'leg-extension-start.85b630ff', finish: 'leg-extension-finish.e67757a4', startAlt: 'Start: seated at a leg extension machine with the knees bent and the pad on the front of the ankles.', finishAlt: 'Finish: knees straightened, lifting the pad until the legs are almost straight.', ...ek('Leg extension (0142)', 63) },
  'hip-abduction': { start: 'hip-abduction-start.e220bb6b', finish: 'hip-abduction-finish.b4389426', startAlt: 'Start: seated at a hip abduction machine with the knees together against the pads.', finishAlt: 'Finish: knees pushed apart against the pads.', ...ek('Hip abduction machine (0156)', 58) },
  'hip-adduction': { start: 'hip-adduction-start.db16fe09', finish: 'hip-adduction-finish.9ebef261', startAlt: 'Start: seated at a hip adduction machine with the legs apart against the pads.', finishAlt: 'Finish: legs squeezed together against the pads.', ...ek('Hip adduction machine (0157)', 57) },
  'db-deadlift': { start: 'db-deadlift-start.b9ff4b21', finish: 'db-deadlift-finish.f00a683a', startAlt: 'Start: hinged at the hips with bent knees, a dumbbell in each hand by the feet.', finishAlt: 'Finish: standing tall with the dumbbells at the sides of the thighs.', ...ek('Dumbbell deadlift (0107)', 41) },
  'glute-bridge': { start: 'glute-bridge-start.9e718572', finish: 'glute-bridge-finish.75736dfe', startAlt: 'Start: lying on the back with knees bent and feet flat.', finishAlt: 'Finish: hips lifted so the body makes a line from shoulders to knees.', ...ek('Glute bridge (0109)', 41) },
  'pec-deck': { start: 'pec-deck-start.5791363e', finish: 'pec-deck-finish.4502636f', startAlt: 'Start: seated at a chest fly machine with the arms open wide against the pads, elbows bent.', finishAlt: 'Finish: arms brought together in front of the chest.', source: 'Butterfly', sourceUrl: 'https://wger.de/en/exercise/135/view/', author: 'Everkinetic', site: 'wger', license: 'CC BY-SA 3.0', kb: 61 },
};

export type DemoKind = 'video' | 'stills';
export const demoKind = (id: string): DemoKind | null => (DEMOS[id] ? 'video' : STILLS[id] ? 'stills' : null);
/** Every exercise with a demonstration of either kind. */
export const MEDIA_IDS = [...Object.keys(DEMOS), ...Object.keys(STILLS)];
export const mediaKb = (id: string) => (DEMOS[id] ?? STILLS[id])?.kb ?? 0;

/** Why there's no video, for the inventory. Most have no openly licensed footage of the exact movement. */
export const NO_CLIP_REASON = 'No openly licensed demonstration of this exact movement was found.';
export const SKIPPED: Record<string, string> = {
  'chest-press': 'The licensed clips show a lying press, or come from a source whose licence couldn’t be confirmed. Illustrated instead.',
  'seated-row': 'The licensed clips have a moving camera or don’t show the pull clearly. Illustrated instead.',
  'hip-abduction': 'The licensed clips are filmed side-on, which hides the movement. Illustrated instead.',
  'hip-adduction': 'The licensed clip is filmed side-on, which hides the movement. Illustrated instead.',
  'bb-rdl': 'The licensed clips use dumbbells, and the licensed drawing starts from the floor like a conventional deadlift.',
  'calf-press': 'The licensed drawings show a lying calf sled or a seated calf machine, not calf raises on the leg press.',
  'kb-farmer-carry': 'The licensed “farmer walk” clip uses one kettlebell, so it’s shown for the suitcase carry instead.',
  'kb-bent-row': 'The licensed clip sets the bell down between reps (a dead row), which is a different movement.',
};
