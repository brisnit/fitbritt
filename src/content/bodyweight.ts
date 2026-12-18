import type { Exercise } from '../domain/types';
import { D } from './shared';

/**
 * Bodyweight, supported, mobility and cardio movements. These are educational options to choose from.
 * They are not a rehabilitation program, and none has been reviewed by a clinician for you.
 */
type Input = Omit<Exercise, 'machine' | 'capacity' | 'breathing' | 'region' | 'seated' | 'kind'> & Partial<Pick<Exercise, 'region' | 'seated' | 'breathing' | 'machine' | 'kind'>>;
const UP = 'Breathe out as you stand, in as you sit or lower. Never hold your breath.';
const make = (e: Input): Exercise => ({
  kind: 'bodyweight', region: 'lower', seated: false, breathing: UP, capacity: 'No added weight. Hold a support whenever you like.',
  measure: 'reps', supported: false, machine: e.why ?? '', ...e,
});
const SUPPORT = 'Hold a sturdy counter, rail or chair back that won’t slide.';

export const SQUAT_STEPS: Exercise[] = [
  make({
    id: 'supported-sit-to-stand', name: 'Supported sit-to-stand', family: 'squat', pattern: 'squat', level: 'beginner', supported: true, equipment: 'Sturdy chair',
    primary: ['quads', 'glutes'], secondary: ['core'], joints: ['knee', 'hip'], demands: D(2, 1, 0, 0, 1, 0),
    height: 'A standard chair seat, about 17–18 inches (43–46 cm). Use the armrests or a support in front.',
    why: 'Practises standing up from a chair with your hands helping, building leg strength for everyday life.',
    tips: ['Scoot to the front of the seat.', 'Feet under your knees.', 'Lean forward, then stand.', 'Use your hands as much as you need.'],
    setup: ['Put a sturdy chair with armrests against a wall so it can’t slide.'], seat: 'Sitting near the front of the seat, feet flat and hip-width.',
    grip: 'Hands on the armrests, or on a support in front of you.',
    cues: ['Lean your chest forward over your feet.', 'Press through your feet and hands to stand.', 'Reach back for the seat and sit down slowly.'],
    mistakes: ['Dropping into the chair.', 'Feet too far forward.'],
    alternatives: ['raised-sit-to-stand', 'leg-press'], safety: ['Stand up slowly, especially if you sometimes get lightheaded.'],
    differs: 'The first step. Your hands help as much as you need.', variants: { reduced: 'raised-sit-to-stand', seated: 'leg-press' },
  }),
  make({
    id: 'raised-sit-to-stand', name: 'Raised chair sit-to-stand', family: 'squat', pattern: 'squat', level: 'beginner', supported: true, equipment: 'Sturdy chair',
    primary: ['quads', 'glutes'], secondary: ['core'], joints: ['knee', 'hip'], demands: D(1, 1, 0, 0, 1, 0),
    height: 'Raise the seat with a firm cushion, or use a taller chair, so your knees bend less.',
    why: 'Standing up from a higher seat, so your knees and hips bend less while you build strength.',
    tips: ['Firm cushion on the seat.', 'Lean forward first.', 'Push through your whole foot.', 'Sit down slowly.'],
    setup: ['Add a firm cushion to a sturdy chair, or use a higher seat.'], seat: 'Sitting near the front, feet flat.',
    grip: 'Hands on the armrests or your thighs.', cues: ['Lean forward.', 'Stand up tall.', 'Sit back down with control.'],
    mistakes: ['Using a soft or sliding cushion.'], alternatives: ['supported-sit-to-stand', 'leg-press'],
    safety: ['Make sure the cushion can’t slide.'], differs: 'Less knee bend than a standard chair.', variants: { seated: 'leg-press' },
  }),
  make({
    id: 'assisted-partial-squat', name: 'Assisted partial squat', family: 'squat', pattern: 'squat', level: 'beginner', supported: true, equipment: 'Sturdy chair',
    primary: ['quads', 'glutes'], secondary: ['core'], joints: ['knee', 'hip'], demands: D(1, 1, 0, 0, 1, 0),
    why: 'A small squat while holding a support. You choose the depth, so it fits whatever range is comfortable.',
    tips: ['Hold a sturdy support.', 'Bend only a little.', 'Knees follow your toes.', 'Stand tall.'],
    setup: [SUPPORT], seat: 'Standing tall, feet hip-width, hands on the support.', grip: 'Light hands on the support.',
    cues: ['Bend your knees and hips a little, as if starting to sit.', 'Stop well before it feels strained.', 'Stand tall again.'],
    mistakes: ['Going deeper than is comfortable.', 'Letting the knees cave in.'],
    alternatives: ['raised-sit-to-stand', 'leg-press'], safety: ['There’s no required depth.'],
    differs: 'No seat to aim for, so the depth is entirely up to you.', variants: { seated: 'leg-press' },
  }),
  make({
    id: 'high-box-squat', name: 'High box squat', family: 'squat', pattern: 'squat', level: 'beginner', equipment: 'Box or bench',
    primary: ['quads', 'glutes'], secondary: ['core'], joints: ['knee', 'hip'], demands: D(1, 1, 0, 1, 1, 1),
    height: 'A box or bench at about knee height or higher.',
    why: 'A squat back to a tall box that you touch lightly, building control without a deep bend.',
    tips: ['Tall box behind you.', 'Arms forward for balance.', 'Touch lightly.', 'Stand tall.'],
    setup: ['Stand in front of a sturdy box or bench at about knee height.'], seat: 'Standing, the box just behind your heels.', grip: 'Arms forward, or hold a support.',
    cues: ['Sit back until you touch the box lightly.', 'Stand up without rocking.'], mistakes: ['Dropping onto the box.'],
    alternatives: ['raised-sit-to-stand', 'box-squat'], safety: ['Make sure the box can’t slide.'],
    differs: 'Like a box squat, with a taller target, so less knee bend.', variants: { supported: 'assisted-partial-squat', seated: 'leg-press' },
  }),
  make({
    id: 'box-squat', name: 'Box squat', family: 'squat', pattern: 'squat', level: 'beginner', equipment: 'Box or bench',
    primary: ['quads', 'glutes'], secondary: ['core'], joints: ['knee', 'hip'], demands: D(2, 2, 0, 1, 1, 1),
    height: 'A box or bench at about standard chair height.',
    why: 'A bodyweight squat to a box, which sets a steady depth and gives you somewhere to touch down.',
    tips: ['Box behind you.', 'Chest up.', 'Touch lightly.', 'Stand tall.'],
    setup: ['Stand in front of a sturdy box or bench at about chair height.'], seat: 'Standing, the box just behind your heels.', grip: 'Arms forward for balance.',
    cues: ['Sit back until you touch the box lightly.', 'Keep your chest up.', 'Stand up by pushing the floor away.'], mistakes: ['Dropping onto the box.', 'Rocking back to get up.'],
    alternatives: ['high-box-squat', 'leg-press'], safety: ['Make sure the box can’t slide.'],
    differs: 'A step past the high box squat, with no weight.', variants: { reduced: 'high-box-squat', supported: 'supported-sit-to-stand', seated: 'leg-press' },
  }),
  make({
    id: 'bodyweight-squat', name: 'Bodyweight squat', family: 'squat', pattern: 'squat', level: 'intermediate', equipment: 'None',
    primary: ['quads', 'glutes'], secondary: ['core', 'hamstrings'], joints: ['knee', 'hip', 'ankle'], demands: D(3, 2, 0, 1, 2, 1),
    why: 'A free squat with no box or weight. Builds leg strength and control through whatever depth suits you.',
    tips: ['Feet a little wider than hip-width.', 'Knees follow your toes.', 'Chest up.', 'Only as deep as feels comfortable.'],
    setup: ['Clear space around you. Stand near a support if you like.'], seat: 'Standing tall.', grip: 'Arms forward for balance.',
    cues: ['Sit down between your heels.', 'Stop at a depth that feels comfortable.', 'Stand up tall.'], mistakes: ['Heels lifting.', 'Knees caving in.', 'Forcing depth.'],
    alternatives: ['box-squat', 'leg-press'], safety: ['There’s no required depth.'],
    differs: 'No box to set the depth, so it asks for more control.', variants: { reduced: 'box-squat', supported: 'assisted-partial-squat', seated: 'leg-press' },
  }),
];

export const MORE_BODYWEIGHT: Exercise[] = [
  make({
    id: 'hip-hinge', name: 'Unloaded hip hinge', family: 'hinge', pattern: 'hinge', level: 'beginner', equipment: 'None',
    primary: ['hamstrings', 'glutes'], secondary: ['lower back'], joints: ['hip', 'back'], demands: D(1, 1, 1, 1, 1, 1),
    why: 'Learns the hip-hinge pattern behind every deadlift, with no weight at all.',
    tips: ['Hands on your hips.', 'Push your hips back.', 'Soft knees.', 'Back long.'],
    setup: ['Stand tall with your feet hip-width. A dowel along your back can help you feel a straight spine.'], seat: 'Standing tall.',
    grip: 'Hands on your hips, or holding a dowel against your back.',
    cues: ['Push your hips back as if closing a door behind you.', 'Let your chest come forward with a long back.', 'Squeeze your glutes to stand tall.'],
    mistakes: ['Bending at the waist instead of the hips.', 'Bending the knees a lot.'],
    alternatives: ['supported-hip-hinge', 'kb-elevated-deadlift'], safety: ['Only go as far as your back stays long.'],
    differs: 'The skill underneath every deadlift. Start here.', variants: { supported: 'supported-hip-hinge' },
  }),
  make({
    id: 'supported-hip-hinge', name: 'Supported hip hinge', family: 'hinge', pattern: 'hinge', level: 'beginner', supported: true, equipment: 'Sturdy chair',
    primary: ['hamstrings', 'glutes'], secondary: ['lower back'], joints: ['hip', 'back'], demands: D(1, 1, 1, 0, 1, 0),
    why: 'The hip hinge with your hands on a support, so balance isn’t a concern while you learn it.',
    tips: ['Hands on a sturdy support.', 'Step back a little.', 'Push your hips back.', 'Stand tall.'],
    setup: [SUPPORT, 'Step back so your arms are nearly straight.'], seat: 'Standing tall, hands on the support.', grip: 'Light hands on the support.',
    cues: ['Push your hips back, letting your chest lower toward the support.', 'Keep your back long.', 'Squeeze your glutes to stand tall.'],
    mistakes: ['Leaning heavily on the hands.', 'Rounding.'], alternatives: ['hip-hinge', 'hip-extension'], safety: ['Only go as far as your back stays long.'],
    differs: 'The unloaded hinge with support. The gentlest place to start.',
  }),
  make({
    id: 'wall-push-up', name: 'Wall push-up', pattern: 'push', level: 'beginner', equipment: 'Wall', region: 'upper', supported: true,
    primary: ['chest', 'triceps'], secondary: ['shoulders', 'core'], joints: ['shoulder', 'elbow', 'wrist'], demands: D(0, 0, 0, 0, 1, 0),
    breathing: 'Breathe out as you push away, in as you lower. Never hold your breath.',
    why: 'A push-up against a wall, which builds pushing strength with no floor work.',
    tips: ['Hands at shoulder height.', 'Body in one line.', 'Lower slowly.', 'Push away.'],
    setup: ['Stand an arm’s length from a wall.'], seat: 'Hands on the wall at shoulder height and width.', grip: 'Flat hands, fingers up.',
    cues: ['Bend your elbows to bring your chest toward the wall.', 'Push back to straight arms.'], mistakes: ['Sagging at the hips.', 'Flaring the elbows wide.'],
    alternatives: ['chest-press'], safety: ['Make sure your shoes won’t slip.'], variants: { seated: 'chest-press' },
  }),
  make({
    id: 'glute-bridge', name: 'Glute bridge', pattern: 'hinge', level: 'beginner', equipment: 'None',
    primary: ['glutes'], secondary: ['hamstrings', 'core'], joints: ['hip', 'back'], demands: D(1, 1, 1, 0, 1, 0, { floor: true }),
    why: 'Lifts your hips from the floor to strengthen the glutes, with your back supported.',
    tips: ['Knees bent, feet flat.', 'Press through your heels.', 'Lift until hips line up with knees.', 'Lower slowly.'],
    setup: ['Lie on your back on a mat, knees bent and feet flat.'], seat: 'Lying on your back, arms by your sides.', grip: 'Arms relaxed on the floor.',
    cues: ['Press your heels down and lift your hips.', 'Pause, then lower slowly.'], mistakes: ['Arching the lower back to go higher.'],
    alternatives: ['hip-extension', 'supported-hip-hinge'], safety: ['Needs getting down to and up from the floor.'], variants: { seated: 'hip-extension' },
  }),
  make({
    id: 'standing-calf-raise', name: 'Supported calf raise', pattern: 'single-joint', level: 'beginner', supported: true, equipment: 'Wall',
    primary: ['calves'], secondary: [], joints: ['ankle'], demands: D(0, 0, 0, 1, 1, 0),
    why: 'Rises onto the balls of your feet while holding a support, strengthening the calves and ankles.',
    tips: ['Hold a support.', 'Rise slowly.', 'Pause at the top.', 'Lower all the way.'],
    setup: ['Stand facing a wall or counter.'], seat: 'Feet hip-width, hands on the support.', grip: 'Light hands on the support.',
    cues: ['Rise up onto the balls of your feet.', 'Lower your heels slowly.'], mistakes: ['Bouncing.'],
    alternatives: ['calf-press'], safety: ['Hold on throughout.'], variants: { seated: 'calf-press' },
  }),
];

const mob = (e: Omit<Input, 'pattern' | 'level'>): Exercise => make({ kind: 'mobility', pattern: 'mobility', level: 'beginner', breathing: 'Breathe slowly and easily. Never hold your breath.', ...e });
export const MOBILITY: Exercise[] = [
  mob({
    id: 'seated-knee-extension', name: 'Seated knee straightening', equipment: 'Sturdy chair', seated: true, supported: true, perSide: true,
    primary: ['quads'], secondary: [], joints: ['knee'], demands: D(1, 0, 0, 0, 0, 0),
    why: 'Gently straightens one knee at a time from a chair, moving the knee through a comfortable range.',
    tips: ['Sit tall.', 'Straighten slowly.', 'Pause, then lower.', 'Stay in a comfortable range.'],
    setup: ['Sit tall on a sturdy chair, feet flat.'], seat: 'Seated tall, hands on the seat.', cues: ['Straighten one knee as far as is comfortable.', 'Pause, lower slowly, then switch.'],
    mistakes: ['Kicking.'], alternatives: ['leg-extension'], safety: ['Stay in a range that feels easy.'],
  }),
  mob({
    id: 'seated-march', name: 'Seated march', equipment: 'Sturdy chair', seated: true, supported: true,
    primary: ['quads', 'core'], secondary: [], joints: ['hip'], demands: D(1, 1, 0, 0, 1, 0),
    why: 'Lifts one knee then the other from a chair, warming up the hips with no balance demand.',
    tips: ['Sit tall.', 'Lift one knee a little.', 'Alternate slowly.'],
    setup: ['Sit tall on a sturdy chair, feet flat.'], seat: 'Seated tall, hands on the seat.', cues: ['Lift one knee a few inches.', 'Lower it and switch.'],
    mistakes: ['Leaning back.'], alternatives: ['recumbent'], safety: ['Keep it slow and easy.'],
  }),
  mob({
    id: 'ankle-circles', name: 'Seated ankle circles', equipment: 'Sturdy chair', seated: true, supported: true, perSide: true, region: 'lower',
    primary: ['calves'], secondary: [], joints: ['ankle'], demands: D(0, 0, 0, 0, 0, 0),
    why: 'Circles each ankle slowly to keep it moving freely.', tips: ['Sit tall.', 'Lift one foot slightly.', 'Slow circles both ways.'],
    setup: ['Sit on a sturdy chair.'], seat: 'Seated tall, one foot lifted a little.', cues: ['Circle the foot slowly.', 'Change direction, then switch feet.'],
    mistakes: ['Rushing.'], alternatives: ['calf-press'], safety: ['Keep circles small if they feel tight.'],
  }),
  mob({
    id: 'seated-rotation', name: 'Seated trunk rotation', equipment: 'Sturdy chair', seated: true, supported: true, region: 'core',
    primary: ['core', 'upper back'], secondary: [], joints: ['back'], demands: D(0, 0, 1, 0, 0, 0),
    why: 'Turns your upper body gently side to side to keep the mid-back moving.', tips: ['Sit tall.', 'Arms crossed on your chest.', 'Turn slowly.', 'Stop before it pulls.'],
    setup: ['Sit tall on a sturdy chair, feet flat.'], seat: 'Arms crossed over your chest.', cues: ['Turn to one side as far as is comfortable.', 'Return to centre, then turn the other way.'],
    mistakes: ['Twisting fast.'], alternatives: ['seated-row'], safety: ['Skip it if twisting is restricted for your back.'],
  }),
  mob({
    id: 'wall-slides', name: 'Wall slides', equipment: 'Wall', region: 'upper', supported: true,
    primary: ['shoulders', 'upper back'], secondary: [], joints: ['shoulder'], demands: D(0, 0, 0, 0, 0, 1),
    why: 'Slides your arms up a wall to move the shoulders through a comfortable overhead range.', tips: ['Back to the wall.', 'Forearms on the wall.', 'Slide up slowly.', 'Stop before it pinches.'],
    setup: ['Stand with your back against a wall, feet a little forward.'], seat: 'Elbows bent, forearms against the wall.', cues: ['Slide your arms up as far as is comfortable.', 'Slide them back down.'],
    mistakes: ['Arching away from the wall.'], alternatives: ['kb-halo'], safety: ['Stop short of any pinch in the shoulder.'],
  }),
  mob({
    id: 'seated-hamstring-stretch', name: 'Seated hamstring stretch', equipment: 'Sturdy chair', seated: true, supported: true, measure: 'seconds', perSide: true,
    primary: ['hamstrings'], secondary: [], joints: ['hip', 'knee'], demands: D(0, 1, 1, 0, 0, 0),
    why: 'Stretches the back of the thigh from a chair, with no floor work.', tips: ['Sit at the front of the chair.', 'One leg straight, heel down.', 'Hinge forward a little.', 'Easy stretch only.'],
    setup: ['Sit at the front of a sturdy chair.'], seat: 'One leg straight out, heel on the floor.', cues: ['Lean forward from the hips with a long back.', 'Hold an easy stretch, then switch.'],
    mistakes: ['Rounding to reach the toes.', 'Bouncing.'], alternatives: ['leg-curl'], safety: ['A mild stretch, never pain.'],
  }),
  mob({
    id: 'cat-cow', name: 'Cat-cow', equipment: 'None', region: 'core',
    primary: ['lower back', 'upper back'], secondary: ['core'], joints: ['back', 'knee', 'wrist'], demands: D(3, 1, 1, 1, 0, 0, { floor: true, kneeling: true }),
    why: 'Gently rounds and arches the spine on hands and knees to keep the back moving.', tips: ['Hands under shoulders.', 'Knees under hips.', 'Move slowly with your breath.'],
    setup: ['Kneel on a mat on your hands and knees.'], seat: 'Hands under shoulders, knees under hips.', cues: ['Round your back up toward the ceiling.', 'Then let your chest sink gently.'],
    mistakes: ['Forcing the range.'], alternatives: ['seated-rotation'], safety: ['Involves kneeling and floor work.'], variants: { seated: 'seated-rotation' },
  }),
];

const cardio = (e: Omit<Input, 'pattern' | 'level' | 'kind'>): Exercise => make({
  kind: 'cardio', pattern: 'cardio', level: 'beginner', measure: 'minutes', breathing: 'Easy, steady breathing. You should be able to hold a conversation.', ...e,
});
export const CARDIO: Exercise[] = [
  cardio({
    id: 'recumbent', name: 'Recumbent bike', equipment: 'Recumbent bike', seated: true, supported: true, primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'],
    joints: ['knee', 'hip'], demands: D(2, 1, 0, 0, 2, 0), why: 'Easy cardio in a wide, supported seat that’s gentle on the joints.',
    tips: ['Set the seat so your knee stays slightly bent at the furthest point.', 'Low resistance.', 'Easy, steady pace.'],
    setup: ['Slide the seat so your leg is almost straight at the bottom of each pedal stroke.'], seat: 'Back against the backrest, feet strapped in.',
    cues: ['Pedal smoothly at an easy pace.', 'Hold a conversation pace.'], mistakes: ['Seat so far forward the knees bend sharply.'],
    alternatives: ['arms', 'stepper'], safety: ['Stop if you feel chest discomfort, dizziness or unusual shortness of breath.'],
  }),
  cardio({
    id: 'stepper', name: 'Seated stepper', equipment: 'Seated stepper', seated: true, supported: true, primary: ['quads', 'chest'], secondary: ['glutes', 'upper back'],
    joints: ['knee', 'hip', 'shoulder'], demands: D(2, 1, 0, 0, 2, 0), why: 'Arms and legs share the work in a supported seat.',
    tips: ['Adjust the seat first.', 'Push and pull smoothly.', 'Easy pace.'], setup: ['Set the seat so your knees don’t bend sharply.'], seat: 'Seated, hands on the handles.',
    cues: ['Step smoothly with arms and legs together.'], mistakes: ['Rushing.'], alternatives: ['recumbent', 'arms'], safety: ['Stop if you feel chest discomfort, dizziness or unusual shortness of breath.'],
  }),
  cardio({
    id: 'walk', name: 'Treadmill walk', equipment: 'Treadmill', primary: ['quads', 'calves'], secondary: ['glutes', 'hamstrings'], joints: ['knee', 'hip', 'ankle'],
    demands: D(1, 1, 0, 1, 2, 0, { impact: 'low' }), why: 'Flat, easy walking. Use the rails whenever you like.',
    tips: ['Start slowly.', 'Clip on the safety key.', 'Hold the rails if you like.'], setup: ['Clip the safety key to your clothing.', 'Start at a slow speed with no incline.'],
    seat: 'Standing near the front, hands on the rails if you like.', cues: ['Walk at a pace where you can still talk.'], mistakes: ['Starting too fast.'],
    alternatives: ['recumbent'], safety: ['Slow down gradually before you step off.'],
  }),
  cardio({
    id: 'arms', name: 'Arm bike', equipment: 'Arm bike', seated: true, supported: true, region: 'upper', primary: ['shoulders', 'upper back'], secondary: ['biceps', 'triceps'],
    joints: ['shoulder', 'elbow'], demands: D(0, 0, 0, 0, 2, 0), why: 'Cardio for your upper body, a good choice when your legs need a break.',
    tips: ['Handles at shoulder height.', 'Low resistance.', 'Smooth circles.'], setup: ['Set the seat so the handles line up with your shoulders.'], seat: 'Seated tall, feet flat.',
    cues: ['Turn the handles in smooth circles.'], mistakes: ['Shrugging.'], alternatives: ['recumbent'], safety: ['Stop if you feel chest discomfort, dizziness or unusual shortness of breath.'],
  }),
];

export const BODYWEIGHT: Exercise[] = [...SQUAT_STEPS, ...MORE_BODYWEIGHT, ...MOBILITY, ...CARDIO];
