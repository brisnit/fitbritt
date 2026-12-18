import type { Movement } from '../domain/types';

/**
 * How each built-in exercise relates to the seven movements, and what it helps with in everyday life.
 *
 * - foundation: practises one of the seven movements directly. It counts toward that movement.
 * - combined: several movements at once (a Turkish get-up). It counts toward each one listed in `also`.
 * - supporting: builds a muscle that one or more movements rely on, such as a curl or a leg extension.
 *   Useful, but it doesn't count as practising the movement, so isolation work is never passed off as one.
 * - mobility and conditioning: range of motion and cardio. Linked to the movements they help, never counted.
 */
export type MovementRole = 'foundation' | 'combined' | 'supporting' | 'mobility' | 'conditioning';
export interface MovementInfo {
  movement: Movement | null;
  /** Other movements it trains as well (foundation and combined), or the ones it supports. */
  also: Movement[];
  role: MovementRole;
  /** What this helps you do, in everyday words. */
  helps: string[];
}

const f = (movement: Movement, helps: string[], also: Movement[] = []): MovementInfo => ({ movement, also, role: 'foundation', helps });
const s = (supports: Movement[], helps: string[]): MovementInfo => ({ movement: null, also: supports, role: 'supporting', helps });
const mob = (supports: Movement[], helps: string[]): MovementInfo => ({ movement: null, also: supports, role: 'mobility', helps });
const cardio = (supports: Movement[], helps: string[]): MovementInfo => ({ movement: null, also: supports, role: 'conditioning', helps });

const CHAIR = ['Get up out of a chair.', 'Sit down with control instead of dropping.', 'Practise a movement you use throughout the day.'];
const LIFT = ['Pick up objects from lower surfaces.', 'Develop hip strength.', 'Practise safe lifting mechanics.'];
const LIFT_FLOOR = ['Lift a heavier box or bag from the floor.', 'Build strength through your hips, legs and back.', 'Practise lifting mechanics with control.'];
const ROW = ['Pull objects toward your body.', 'Carry and manoeuvre everyday items.', 'Develop upper-back strength.'];
const PRESS_OUT = ['Push open a heavy door.', 'Push yourself up from a chair, bed or the floor.', 'Push a shopping cart or a stroller.'];
const PRESS_UP = ['Lift things onto a high shelf.', 'Put a bag in an overhead bin.', 'Reach overhead more comfortably.'];
const SQUAT_LOAD = ['Stand up from low seats, and from the floor with help.', 'Carry something while getting up.', 'Build lasting leg strength.'];
const STEP = ['Climb stairs more comfortably.', 'Step up onto a kerb or into a car.', 'Feel steadier on one leg.'];
const ANTI = ['Stay steady when something pulls you sideways.', 'Turn and reach with a strong, controlled trunk.', 'Transfer force between your legs and arms.'];
const WALK = ['Walk farther without needing a break.', 'Get around independently.', 'Keep your heart and legs in good working order.'];

export const MOVEMENT_MAP: Record<string, MovementInfo> = {
  // Machines and cables
  'chest-press': f('push', PRESS_OUT),
  'incline-press': f('push', ['Push things up and away, onto a shelf or a counter.', 'Push open a heavy door.', 'Build pushing strength with your back supported.']),
  'pec-deck': s(['push'], ['Hug and carry bulky items in front of you.', 'Strengthen the chest muscles behind pushing.', 'Bring your arms together against resistance.']),
  'seated-row': f('pull', ROW),
  'supported-row': f('pull', ['Pull open a heavy door or drawer.', 'Carry and manoeuvre everyday items.', 'Develop upper-back strength, with a pad to lean on.']),
  'lat-pulldown': f('pull', ['Pull down a blind, a garage door or a high window.', 'Bring things down from a high shelf with control.', 'Keep your shoulders strong and steady.']),
  'shoulder-press': f('push', PRESS_UP),
  'lateral-raise': s(['push'], ['Lift your arms out to the side, as you do to dress or reach.', 'Strengthen the shoulders.', 'Hold things away from your body.']),
  'bicep-curl': s(['pull'], ['Carry a grocery bag or laundry basket in front of you.', 'Lift and hold things with bent arms.', 'Strengthen the arms that help you pull.']),
  'cable-curl': s(['pull'], ['Carry a grocery bag or laundry basket in front of you.', 'Lift and hold things with bent arms.', 'Strengthen the arms that help you pull.']),
  'tricep-extension': s(['push'], ['Push up from the armrests of a chair.', 'Straighten your arms against resistance.', 'Strengthen the arms that help you push.']),
  'cable-pressdown': s(['push'], ['Push up from the armrests of a chair.', 'Press down on a cane, rail or counter.', 'Strengthen the arms that help you push.']),
  'leg-curl': s(['hinge', 'gait'], ['Keep a strong stride when you walk.', 'Control your knees on stairs and slopes.', 'Strengthen the hamstrings at the back of the thigh.']),
  'leg-extension': s(['squat', 'lunge'], ['Straighten your knees to stand up.', 'Climb stairs more comfortably.', 'Strengthen the thigh muscles that protect the knee.']),
  'leg-press': f('squat', ['Stand up from a chair.', 'Climb stairs with stronger legs.', 'Build leg strength with your back supported and no balance needed.']),
  'hip-abduction': s(['gait', 'lunge'], ['Feel steadier on one leg.', 'Walk with less side-to-side sway.', 'Step sideways, in and out of a car or bath.']),
  'hip-adduction': s(['gait', 'lunge'], ['Steady your hips and knees as you walk.', 'Keep your knees in line on stairs.', 'Strengthen the inner thighs.']),
  'hip-extension': f('hinge', ['Drive up from a chair or up a step.', 'Push your hips forward to stand tall.', 'Strengthen the glutes behind every lift.'], ['gait']),
  'calf-press': s(['gait'], ['Push off with each step when you walk.', 'Rise onto your toes to reach a high shelf.', 'Keep your ankles steady.']),
  'ab-crunch': s(['rotation'], ['Sit up from lying down.', 'Support your trunk when you lift.', 'Strengthen the abdominal muscles.']),
  // Kettlebells
  'kb-deadlift': f('hinge', LIFT),
  'kb-elevated-deadlift': f('hinge', ['Pick up objects from a low step or shelf.', 'Practise lifting mechanics with less bending.', 'Develop hip strength.']),
  'kb-rdl': f('hinge', ['Bend to load a dishwasher or reach a low drawer.', 'Strengthen the back of your legs and hips.', 'Practise a long, strong back while bending.']),
  'kb-suitcase-deadlift': f('hinge', ['Pick up one bag or suitcase from beside you.', 'Stay straight with weight on one side.', 'Develop hip strength.'], ['rotation']),
  'kb-farmer-carry': f('gait', ['Carry groceries in both hands.', 'Walk steadily while carrying.', 'Build grip and upper-back strength.']),
  'kb-suitcase-carry': f('gait', ['Carry one heavy bag without leaning.', 'Keep your trunk steady while you walk.', 'Build grip strength.'], ['rotation']),
  'kb-supported-row': f('pull', ROW),
  'kb-bent-row': f('pull', ['Lift things out of a car trunk.', 'Pull objects toward you while bent forward.', 'Develop upper-back strength.'], ['hinge']),
  'kb-floor-press': f('push', ['Push yourself up from the floor or a bed.', 'Push heavy things away from you.', 'Build pushing strength with the floor supporting you.']),
  'kb-seated-press': f('push', PRESS_UP),
  'kb-standing-press': f('push', ['Lift things onto a high shelf while standing.', 'Put a bag in an overhead bin.', 'Keep your trunk steady with your arms overhead.']),
  'kb-halo': mob(['push', 'rotation'], ['Move your shoulders through a comfortable circle.', 'Reach behind your head, as when washing your hair.', 'Keep your upper back moving.']),
  'kb-goblet-squat': f('squat', SQUAT_LOAD),
  'kb-box-squat': f('squat', ['Sit down and stand up from a low seat with control.', 'Carry something while getting up.', 'Build leg strength with a box to guide you.']),
  'kb-swing': f('hinge', ['Move quickly and powerfully from the hips.', 'Build hip strength and stamina together.', 'Recover your footing faster.']),
  'kb-swing-one-hand': f('hinge', ['Move powerfully from the hips with one hand.', 'Keep your trunk steady against a pull to one side.', 'Build hip strength and stamina.'], ['rotation']),
  'kb-clean': f('hinge', ['Lift something from low down to your shoulder in one smooth move.', 'Move quickly and powerfully from the hips.', 'Build coordination.'], ['pull']),
  'kb-turkish-get-up': { movement: null, also: ['rotation', 'lunge', 'push'], role: 'combined', helps: ['Get up from the floor.', 'Stay steady while moving through many positions.', 'Coordinate your whole body.'] },
  // Dumbbells
  'db-deadlift': f('hinge', LIFT),
  'db-rdl': f('hinge', ['Bend to load a dishwasher or reach a low drawer.', 'Strengthen the back of your legs and hips.', 'Practise a long, strong back while bending.']),
  'db-goblet-squat': f('squat', SQUAT_LOAD),
  'db-seated-press': f('push', PRESS_UP),
  'db-supported-row': f('pull', ROW),
  'db-floor-press': f('push', ['Push yourself up from the floor or a bed.', 'Push heavy things away from you.', 'Build pushing strength with the floor supporting you.']),
  // Barbells
  'bb-rdl': f('hinge', ['Bend to pick things up without rounding your back.', 'Strengthen the back of your legs and hips.', 'Build lifting strength.']),
  'trap-bar-deadlift': f('hinge', LIFT_FLOOR, ['squat']),
  'trap-bar-high': f('hinge', ['Lift heavier things from knee height.', 'Build lifting strength with less bending.', 'Develop hip strength.']),
  'rack-pull': f('hinge', ['Lift heavy things from knee height.', 'Build back and grip strength.', 'Practise standing tall under load.']),
  'deadlift': f('hinge', LIFT_FLOOR),
  'sumo-deadlift': f('hinge', LIFT_FLOOR, ['squat']),
  'front-squat': f('squat', SQUAT_LOAD),
  'back-squat': f('squat', SQUAT_LOAD),
  // Bodyweight
  'supported-sit-to-stand': f('squat', CHAIR),
  'raised-sit-to-stand': f('squat', ['Get up out of a higher chair or the side of a bed.', 'Maintain lower-body independence.', 'Practise standing with less knee bend.']),
  'assisted-partial-squat': f('squat', ['Lower and rise with control, holding on.', 'Maintain lower-body independence.', 'Practise a movement used throughout the day.']),
  'high-box-squat': f('squat', CHAIR),
  'box-squat': f('squat', ['Sit down on and get up from a lower seat.', 'Maintain lower-body independence.', 'Build leg strength.']),
  'bodyweight-squat': f('squat', ['Get up from low seats.', 'Bend down to reach low things.', 'Build leg strength anywhere.']),
  'hip-hinge': f('hinge', ['Bend forward to pick things up without rounding your back.', 'Learn the pattern behind every safe lift.', 'Move from the hips.']),
  'supported-hip-hinge': f('hinge', ['Bend forward at a counter or sink.', 'Learn the pattern behind every safe lift, holding on.', 'Move from the hips.']),
  'wall-push-up': f('push', ['Push yourself up from a supported position.', 'Push open a door.', 'Build pushing strength with no floor work.']),
  'glute-bridge': f('hinge', ['Shift and roll over in bed.', 'Push your hips up to stand tall.', 'Strengthen the glutes behind walking and lifting.']),
  'standing-calf-raise': s(['gait'], ['Push off with each step when you walk.', 'Rise onto your toes to reach a high shelf.', 'Keep your ankles steady.']),
  // Mobility
  'seated-knee-extension': mob(['squat', 'lunge'], ['Keep your knees moving comfortably.', 'Straighten your legs fully to stand and walk.', 'Warm up your knees gently.']),
  'seated-march': mob(['gait'], ['Lift your feet for steps and kerbs.', 'Warm up the hips for walking.', 'Keep moving when standing isn’t easy.']),
  'ankle-circles': mob(['gait'], ['Keep your ankles moving for steadier walking.', 'Warm up before a walk.', 'Ease stiffness after sitting.']),
  'seated-rotation': f('rotation', ['Turn to look behind you, as when reversing a car.', 'Reach across your body.', 'Keep your mid-back moving comfortably.']),
  'wall-slides': mob(['push'], ['Reach up to high shelves more comfortably.', 'Keep your shoulders moving.', 'Stand taller.']),
  'seated-hamstring-stretch': mob(['hinge'], ['Bend forward more comfortably.', 'Reach toward your feet to put on shoes and socks.', 'Ease tight hamstrings.']),
  'cat-cow': mob(['hinge', 'rotation'], ['Ease a stiff back.', 'Move your spine through a comfortable range.', 'Warm up for bending and lifting.']),
  // Cardio
  'recumbent': cardio(['gait'], ['Build stamina for walking, with your back supported.', 'Keep your heart healthy.', 'Move your knees and hips gently.']),
  'stepper': cardio(['gait'], ['Build stamina for walking and stairs, seated.', 'Keep your heart healthy.', 'Use arms and legs together.']),
  'walk': f('gait', ['Walk farther without needing a break.', 'Walk with rails to hold whenever you like.', 'Keep your heart and legs in good working order.']),
  'arms': cardio([], ['Build stamina when your legs need a break.', 'Keep your heart healthy.', 'Keep your shoulders moving.']),
  // Added for Strength for Life
  'supported-weight-shift': f('lunge', ['Move your weight from one foot to the other with confidence.', 'Prepare for stairs and stepping over things.', 'Feel steadier on one leg.']),
  'supported-split-stance': f('lunge', ['Feel steadier on one leg.', 'Prepare for stairs and kerbs.', 'Build strength with a very small knee bend.']),
  'low-step-up': f('lunge', STEP),
  'supported-split-squat': f('lunge', STEP),
  'reverse-lunge': f('lunge', ['Climb stairs and step over obstacles.', 'Get up from kneeling or low positions.', 'Develop single-leg stability.']),
  'forward-lunge': f('lunge', ['Step confidently over obstacles.', 'Catch yourself with a longer step.', 'Develop single-leg stability.']),
  'seated-pallof-press': f('rotation', ANTI),
  'pallof-press': f('rotation', ANTI),
  'cable-rotation': f('rotation', ['Turn to pass things across your body.', 'Twist and reach with control.', 'Transfer force from your legs to your arms.']),
  'supported-walk': f('gait', ['Walk with confidence, holding on.', 'Get around independently.', 'Build stamina at your own pace.']),
  'everyday-walk': f('gait', WALK),
  'incline-push-up': f('push', ['Push yourself up from a supported position.', 'Push heavy things away.', 'Build pushing strength without getting on the floor.']),
};
