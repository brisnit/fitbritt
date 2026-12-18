import type { TemplateItem, WorkoutCollection } from '../domain/types';

/**
 * Kettlebell collections. Steady sets with rest, never timed circuits, and no swings or other ballistic
 * movements: those stay something you add yourself. Every collection can be edited, and reset.
 */
const i = (exerciseId: string, sets: number, reps: number, restSec = 75): TemplateItem => ({ exerciseId, sets, reps, restSec });
const c = (id: string, name: string, focus: string, minutes: number, items: TemplateItem[]): WorkoutCollection => ({ id, name, focus, group: 'kettlebell', minutes, items, createdAt: '' });

export const COLLECTIONS: WorkoutCollection[] = [
  c('kb-foundations', 'Kettlebell Foundations', 'Learn the basics with a light bell', 20, [i('kb-elevated-deadlift', 3, 8), i('kb-supported-row', 3, 8), i('kb-seated-press', 2, 8), i('kb-halo', 2, 6, 60), i('kb-farmer-carry', 2, 30, 60)]),
  c('kb-upper', 'Kettlebell Upper Body', 'Push, pull and shoulders', 25, [i('kb-floor-press', 3, 10), i('kb-supported-row', 3, 10), i('kb-seated-press', 3, 8), i('kb-halo', 2, 6, 60), i('kb-farmer-carry', 2, 30, 60)]),
  c('kb-strength', 'Kettlebell Strength', 'Fewer reps, steady rest', 30, [i('kb-deadlift', 3, 8, 90), i('kb-goblet-squat', 3, 8, 90), i('kb-bent-row', 3, 8, 90), i('kb-standing-press', 3, 6, 90), i('kb-suitcase-carry', 2, 20, 75)]),
  c('kb-carries', 'Kettlebell Carries', 'Grip, posture and steadiness', 15, [i('kb-farmer-carry', 3, 30, 60), i('kb-suitcase-carry', 3, 20, 60), i('kb-suitcase-deadlift', 2, 6)]),
  c('kb-supported', 'Supported Kettlebell Training', 'Seated or with a hand on a support', 20, [i('supported-hip-hinge', 2, 10, 60), i('kb-elevated-deadlift', 3, 8), i('kb-supported-row', 3, 10), i('kb-seated-press', 3, 8), i('kb-halo', 2, 6, 60)]),
  c('kb-full-body', 'Kettlebell Full Body', 'Hinge, push, pull, squat and carry', 30, [i('kb-deadlift', 3, 8), i('kb-floor-press', 3, 8), i('kb-supported-row', 3, 8), i('kb-box-squat', 3, 8), i('kb-farmer-carry', 2, 30, 60)]),
  c('kb-10', '10-Minute Kettlebell Session', 'Three movements, two sets each', 10, [i('kb-deadlift', 2, 8, 60), i('kb-supported-row', 2, 8, 60), i('kb-farmer-carry', 2, 30, 60)]),
  c('kb-20', '20-Minute Kettlebell Session', 'A balanced session at home', 20, [i('kb-elevated-deadlift', 3, 8), i('kb-floor-press', 2, 10), i('kb-supported-row', 3, 8), i('kb-halo', 2, 6, 60), i('kb-farmer-carry', 2, 30, 60)]),
  c('kb-30', '30-Minute Kettlebell Session', 'A fuller session at home or the gym', 30, [i('kb-deadlift', 3, 8, 90), i('kb-box-squat', 3, 8), i('kb-bent-row', 3, 8), i('kb-seated-press', 3, 8), i('kb-suitcase-carry', 2, 20, 60), i('kb-halo', 2, 6, 60)]),
];
