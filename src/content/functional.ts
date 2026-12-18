import type { Exercise } from '../domain/types';
import { BREATHE, D, STOP } from './shared';

/**
 * Lunge, rotation, gait and push options added for Strength for Life, so every one of the seven movements has
 * supported starting points. Educational options to choose from, not a prescription. None has been reviewed by a
 * clinician for you. Knee and balance demands are rated cautiously, so Train within my range leaves them out
 * when they might not suit.
 */
type Input = Omit<Exercise, 'capacity' | 'breathing' | 'region' | 'seated' | 'machine'> & Partial<Pick<Exercise, 'capacity' | 'breathing' | 'region' | 'seated' | 'machine'>>;
const make = (e: Input): Exercise => ({
  region: 'lower', seated: false, breathing: 'Breathe steadily. Never hold your breath.', capacity: 'No added weight. Hold a support whenever you like.',
  measure: 'reps', supported: false, machine: e.why ?? '', ...e,
});
const SUPPORT = 'Hold a sturdy counter, rail or chair back that won’t slide.';

export const FUNCTIONAL: Exercise[] = [
  // ── Lunge: single-leg stability, in small steps ─────────────────────────
  make({
    id: 'supported-weight-shift', name: 'Supported weight shift', kind: 'bodyweight', pattern: 'lunge', level: 'beginner', supported: true, equipment: 'None',
    primary: ['glutes', 'outer hips'], secondary: ['quads', 'calves'], joints: ['hip', 'ankle'], demands: D(1, 1, 0, 1, 0, 0), perSide: true,
    why: 'Practises moving your weight from one foot to the other while holding on, the first step toward stairs and stepping over things.',
    tips: ['Hold the support.', 'One foot a little in front.', 'Shift slowly forward, then back.', 'Stay tall.'],
    setup: [SUPPORT, 'Stand side-on to it, one foot a comfortable step in front of the other.'], seat: 'Standing tall, knees soft, holding the support.',
    cues: ['Shift your weight onto the front foot.', 'Pause, then shift back onto the back foot.', 'Switch feet after your reps.'],
    mistakes: ['Letting go of the support.', 'Locking the knees.'], alternatives: ['supported-split-stance', 'seated-march'],
    safety: ['Keep a hand on the support the whole time.', STOP], differs: 'The gentlest lunge step: no knee bend beyond a soft knee.',
    variants: { seated: 'seated-march' },
  }),
  make({
    id: 'supported-split-stance', name: 'Supported split-stance mini bend', kind: 'bodyweight', pattern: 'lunge', level: 'beginner', supported: true, equipment: 'None',
    primary: ['quads', 'glutes'], secondary: ['outer hips', 'calves'], joints: ['knee', 'hip', 'ankle'], demands: D(1, 1, 0, 1, 1, 1), perSide: true,
    why: 'A very small bend of both knees in a split stance, holding on, to build single-leg steadiness without a deep bend.',
    tips: ['Hold the support.', 'Split stance, feet hip-width apart side to side.', 'Bend only a little.', 'Weight in the front heel.'],
    setup: [SUPPORT, 'Step one foot back, heel lifted, feet hip-width apart side to side.'], seat: 'Standing tall in a split stance.',
    cues: ['Bend both knees a few inches, straight down.', 'Push through the front foot to rise.', 'Switch legs after your reps.'],
    mistakes: ['Leaning forward over the front knee.', 'Bending deeper than feels easy.'], alternatives: ['supported-weight-shift', 'supported-split-squat'],
    safety: ['Keep the bend small. This is not a full lunge.', STOP], differs: 'A shallow bend only. The supported split squat goes deeper.',
    variants: { reduced: 'supported-weight-shift' },
  }),
  make({
    id: 'low-step-up', name: 'Low step-up', kind: 'bodyweight', pattern: 'lunge', level: 'beginner', supported: true, equipment: 'Low step',
    primary: ['quads', 'glutes'], secondary: ['calves', 'outer hips'], joints: ['knee', 'hip', 'ankle'], demands: D(2, 1, 0, 1, 1, 1), perSide: true,
    height: 'A low step, about 4–6 inches (10–15 cm), next to a rail or wall you can hold.',
    why: 'Steps up onto a low step with a rail to hold, practising the movement behind climbing stairs.',
    tips: ['Hold the rail.', 'Whole foot on the step.', 'Press through the heel.', 'Step down slowly.'],
    setup: ['Use the bottom stair or a sturdy, non-slip step beside a rail.'], seat: 'Standing facing the step, a hand on the rail.',
    cues: ['Place your whole foot on the step.', 'Press through it to stand up tall.', 'Step down slowly with the same foot, then switch.'],
    mistakes: ['Pushing off the back foot.', 'A step that’s too high.'], alternatives: ['supported-split-stance', 'leg-press'],
    safety: ['Use the lowest step and always hold the rail.', STOP], differs: 'Like climbing one stair, with a rail.',
    variants: { reduced: 'supported-split-stance', seated: 'leg-press' },
  }),
  make({
    id: 'supported-split-squat', name: 'Supported split squat', kind: 'bodyweight', pattern: 'lunge', level: 'intermediate', supported: true, equipment: 'None',
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'outer hips'], joints: ['knee', 'hip', 'ankle'], demands: D(2, 2, 0, 2, 1, 1), perSide: true,
    why: 'Lowers straight down in a split stance while holding a support, building strength one leg at a time.',
    tips: ['Hold the support.', 'Long stance.', 'Lower straight down.', 'Only as deep as feels easy.'],
    setup: [SUPPORT, 'Take a long step back, back heel lifted.'], seat: 'Standing tall in a long split stance.',
    cues: ['Bend both knees and lower straight down.', 'Stop well before the back knee nears the floor.', 'Push through the front foot to rise.'],
    mistakes: ['Front knee collapsing inward.', 'Going too deep too soon.'], alternatives: ['supported-split-stance', 'low-step-up'],
    safety: ['Never let the back knee touch the floor.', STOP], differs: 'Deeper than the mini bend, still holding on.',
    variants: { reduced: 'supported-split-stance', seated: 'leg-press' },
  }),
  make({
    id: 'reverse-lunge', name: 'Reverse lunge', kind: 'bodyweight', pattern: 'lunge', level: 'intermediate', equipment: 'None',
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'outer hips', 'core'], joints: ['knee', 'hip', 'ankle'], demands: D(3, 2, 1, 2, 2, 2), perSide: true,
    why: 'Steps back into a lunge and returns, building strength and balance for stairs, kerbs and getting up from low places.',
    tips: ['Step back, not out.', 'Lower straight down.', 'Push through the front foot.', 'Hold a support if you like.'],
    setup: ['Stand tall near a support you can reach.'], seat: 'Standing, feet hip-width.',
    cues: ['Step one foot back.', 'Lower both knees as far as is comfortable.', 'Push through the front foot to step back together.'],
    mistakes: ['Wobbling sideways.', 'Back knee slamming down.'], alternatives: ['supported-split-squat', 'low-step-up'],
    safety: ['Hold a support the first few times.', STOP], differs: 'Stepping back is easier to control than stepping forward.',
    variants: { supported: 'supported-split-squat', reduced: 'supported-split-stance', seated: 'leg-press' },
  }),
  make({
    id: 'forward-lunge', name: 'Forward lunge', kind: 'bodyweight', pattern: 'lunge', level: 'intermediate', equipment: 'None',
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'outer hips', 'core'], joints: ['knee', 'hip', 'ankle'], demands: D(3, 2, 1, 3, 2, 2), perSide: true,
    why: 'Steps forward into a lunge and back, the most balance-demanding lunge, for confident stepping.',
    tips: ['Step forward, not too long.', 'Land heel first.', 'Lower straight down.', 'Push back to standing.'],
    setup: ['Clear a flat space with a support nearby.'], seat: 'Standing, feet hip-width.',
    cues: ['Step forward and land softly.', 'Lower as far as is comfortable.', 'Push back to the start.'],
    mistakes: ['Front knee collapsing inward.', 'Rushing.'], alternatives: ['reverse-lunge', 'supported-split-squat'],
    safety: ['Try the reverse lunge first.', STOP], differs: 'Needs more balance than the reverse lunge.',
    variants: { supported: 'supported-split-squat', reduced: 'reverse-lunge', seated: 'leg-press' },
  }),

  // ── Rotation and anti-rotation: trunk steadiness ─────────────────────────
  make({
    id: 'seated-pallof-press', name: 'Seated Pallof press', kind: 'cable', pattern: 'rotation', level: 'beginner', supported: true, seated: true, equipment: 'Cable machine', region: 'core',
    primary: ['core'], secondary: ['shoulders', 'upper back'], joints: ['shoulder'], demands: D(0, 0, 1, 0, 0, 1), perSide: true,
    machine: 'A cable column with the handle at chest height, and a sturdy bench side-on to it.',
    why: 'Holds your trunk still while a cable tries to turn you, seated for support. It trains the steadiness you use to turn and reach.',
    tips: ['Sit tall, side-on.', 'Handle at your chest.', 'Press straight out.', 'Don’t let it turn you.'],
    setup: ['Set the pulley to chest height when seated.', 'Sit side-on to the column on a sturdy bench, feet flat.'], seat: 'Sitting tall, handle held at the middle of your chest.',
    cues: ['Press the handle straight out in front.', 'Hold for a breath without turning.', 'Bring it back to your chest. Switch sides after your reps.'],
    breathing: BREATHE, mistakes: ['Twisting toward the machine.', 'Too much weight.'], alternatives: ['pallof-press', 'seated-rotation'],
    capacity: 'Start with the lightest weight on the stack.', safety: ['Use a light weight you can hold still.', STOP],
    differs: 'The seated version: no balance needed.', variants: { equipment: ['seated-rotation'] },
  }),
  make({
    id: 'pallof-press', name: 'Pallof press', kind: 'cable', pattern: 'rotation', level: 'beginner', equipment: 'Cable machine', region: 'core',
    primary: ['core'], secondary: ['shoulders', 'glutes'], joints: ['shoulder'], demands: D(0, 0, 1, 1, 0, 1), perSide: true,
    machine: 'A cable column with the handle at chest height.',
    why: 'Standing tall, you press a cable straight out and resist being turned. It builds the trunk steadiness behind carrying, reaching and turning.',
    tips: ['Stand side-on.', 'Feet hip-width, knees soft.', 'Press straight out.', 'Stay square.'],
    setup: ['Set the pulley to chest height.', 'Stand side-on, a step away from the column.'], seat: 'Standing tall, handle at the middle of your chest.',
    cues: ['Press the handle straight out.', 'Hold for a breath without turning.', 'Bring it back. Switch sides after your reps.'],
    breathing: BREATHE, mistakes: ['Rotating toward the column.', 'Leaning away.'], alternatives: ['seated-pallof-press', 'kb-suitcase-carry'],
    capacity: 'Start with the lightest weight on the stack.', safety: ['Use a light weight you can hold still.', STOP],
    differs: 'Standing, so the hips and legs help steady you.', variants: { seated: 'seated-pallof-press', supported: 'seated-pallof-press' },
  }),
  make({
    id: 'cable-rotation', name: 'Cable rotation', kind: 'cable', pattern: 'rotation', level: 'intermediate', equipment: 'Cable machine', region: 'core',
    primary: ['core'], secondary: ['shoulders', 'upper back', 'glutes'], joints: ['back', 'shoulder', 'hip'], demands: D(1, 1, 2, 1, 1, 2), perSide: true,
    machine: 'A cable column with the handle at chest height.',
    why: 'Turns your upper body against a light cable, with your hips turning too, to practise controlled turning and passing things across your body.',
    tips: ['Light weight.', 'Arms long, not locked.', 'Turn through hips and trunk together.', 'Slow both ways.'],
    setup: ['Set the pulley to chest height.', 'Stand side-on, an arm’s length away.'], seat: 'Standing tall, both hands on the handle in front of your chest.',
    cues: ['Turn away from the column slowly, pivoting the back foot.', 'Pause, then return slowly.', 'Switch sides after your reps.'],
    breathing: BREATHE, mistakes: ['Yanking the handle.', 'Twisting only from the lower back.'], alternatives: ['pallof-press', 'seated-rotation'],
    capacity: 'Start with the lightest weight on the stack.', safety: ['Skip it if twisting is restricted for your back.', STOP],
    differs: 'Actually turns, where the Pallof press resists turning.', variants: { reduced: 'pallof-press', seated: 'seated-pallof-press' },
  }),

  // ── Gait: walking, the most everyday movement of all ────────────────────
  make({
    id: 'supported-walk', name: 'Supported walk', kind: 'bodyweight', pattern: 'carry', level: 'beginner', supported: true, equipment: 'None', measure: 'minutes',
    primary: ['quads', 'calves'], secondary: ['glutes', 'hamstrings', 'outer hips'], joints: ['knee', 'hip', 'ankle'], demands: D(1, 1, 0, 1, 1, 0, { impact: 'low' }),
    why: 'Walking with something to hold, such as a hallway rail, a shopping cart or treadmill rails, at an easy pace.',
    tips: ['Something to hold.', 'Easy pace.', 'Heel, then toe.', 'Stop whenever you like.'],
    setup: ['Choose a flat route with a rail, wall or cart within reach.'], seat: 'Standing tall, a hand on the support.',
    cues: ['Walk at a pace where you can still talk.', 'Look ahead, not down.', 'Rest whenever you like.'],
    breathing: 'Easy, steady breathing. You should be able to hold a conversation.',
    mistakes: ['Going too far too soon.'], alternatives: ['walk', 'everyday-walk'],
    safety: ['Choose flat, even ground.', STOP], differs: 'Walking with a hand on a support.',
  }),
  make({
    id: 'everyday-walk', name: 'Walk', kind: 'bodyweight', pattern: 'carry', level: 'beginner', equipment: 'None', measure: 'minutes',
    primary: ['quads', 'calves'], secondary: ['glutes', 'hamstrings'], joints: ['knee', 'hip', 'ankle'], demands: D(1, 1, 0, 1, 2, 0, { impact: 'low' }),
    why: 'A walk anywhere, indoors or out, at a pace you choose. Walking is the movement you use most in everyday life.',
    tips: ['Comfortable shoes.', 'Easy pace.', 'Arms swing naturally.', 'Turn back whenever you like.'],
    setup: ['Pick a route you can cut short.'], seat: 'Standing tall.',
    cues: ['Walk at a pace where you can still talk.', 'Look ahead, not down.'],
    breathing: 'Easy, steady breathing. You should be able to hold a conversation.',
    mistakes: ['Going out too fast.'], alternatives: ['supported-walk', 'walk'],
    safety: ['Carry a phone.', STOP], differs: 'Walking without anything to hold.', variants: { supported: 'supported-walk' },
  }),

  // ── Push ────────────────────────────────────────────────────────────────
  make({
    id: 'incline-push-up', name: 'Incline push-up', kind: 'bodyweight', pattern: 'push', level: 'beginner', equipment: 'None', region: 'upper',
    primary: ['chest', 'triceps'], secondary: ['shoulders', 'core'], joints: ['shoulder', 'elbow', 'wrist'], demands: D(0, 0, 1, 1, 1, 1),
    height: 'Hands on a sturdy counter or bench. The higher the surface, the easier it is.',
    why: 'A push-up with your hands on a counter or bench, between a wall push-up and the floor, for pushing strength.',
    tips: ['Hands just wider than shoulders.', 'Body in one line.', 'Lower slowly.', 'Push away.'],
    setup: ['Use a heavy counter or a bench that can’t slide.'], seat: 'Hands on the edge, feet back, body in one line.',
    cues: ['Lower your chest toward the edge.', 'Push back up to straight arms.'],
    breathing: 'Breathe out as you push away, in as you lower. Never hold your breath.',
    mistakes: ['Hips sagging.', 'Flaring elbows wide.'], alternatives: ['wall-push-up', 'chest-press'],
    safety: ['Make sure the surface won’t move.', STOP], differs: 'Harder than a wall push-up, easier than the floor.',
    variants: { reduced: 'wall-push-up', seated: 'chest-press' },
  }),
];
