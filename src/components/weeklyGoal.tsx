import { Stepper } from './ui';

export const WeeklyGoal = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <Stepper label="Workouts a week" value={value ? String(value) : 'No goal'} onMinus={() => onChange(Math.max(0, value - 1))} onPlus={() => onChange(Math.min(7, value + 1))} />
);
