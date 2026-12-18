import { createElement } from 'react';
import { Bike, Dumbbell, Footprints, Leaf, Moon, PersonStanding, Sparkles, Stethoscope, StretchHorizontal, Waves, type LucideIcon } from 'lucide-react-native';
import type { ActivityType, RhythmDay } from '../domain/types';

const ICONS: Record<ActivityType | 'choose', LucideIcon> = {
  strength: Dumbbell, kettlebell: Dumbbell, walk: Footprints, 'outdoor-walk': Footprints, treadmill: Footprints, peloton: Bike, cycling: Bike,
  swim: Waves, mobility: PersonStanding, stretching: StretchHorizontal, pt: Stethoscope, recovery: Leaf, custom: Sparkles, choose: Sparkles,
};
export const activityIcon = (t: ActivityType | 'choose') => ICONS[t] ?? Sparkles;
export const dayIcon = (d: RhythmDay): LucideIcon => (d.kind === 'rest' ? Moon : activityIcon(d.activities[0]?.type ?? 'choose'));

/** An activity's icon, as a component of its own so screens never create one while drawing. */
export function ActivityGlyph({ type, size = 24, color }: { type: ActivityType | 'choose'; size?: number; color: string }) {
  return createElement(activityIcon(type), { size, color });
}
export function DayGlyph({ day, size = 24, color }: { day: RhythmDay; size?: number; color: string }) {
  return createElement(dayIcon(day), { size, color });
}
