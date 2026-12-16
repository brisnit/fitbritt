import { WeeklyGoal } from '../components/weeklyGoal';
import { MultiChoices, SavedField, Page, Section, Stepper, TimeRow, Txt } from '../components/ui';
import { EQUIPMENT } from '../content/exercises';
import { WEEKDAYS } from '../domain/dates';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';

export default function Schedule() {
  const { s, actions, attempt } = useApp();
  const p = sel.prefs(s);
  const set = (x: Parameters<typeof actions.updatePrefs>[0]) => { void attempt(() => actions.updatePrefs(x)); };
  return (
    <Page title="Schedule" subtitle="Today and your reminders follow these times.">
      <Section title="Weekly goal" gap={0}>
        <WeeklyGoal value={p.weeklyTarget} onChange={(weeklyTarget) => set({ weeklyTarget })} />
      </Section>
      <Section title="Gym days">
        <Txt v="small" color="muted">The days that usually work for you. Changing them won’t change your goal.</Txt>
        <MultiChoices options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ id: d, label: WEEKDAYS[d].slice(0, 3) }))} value={p.workoutDays} onChange={(workoutDays) => set({ workoutDays })} />
        <TimeRow label="Gym time" value={p.workoutTime} onChange={(workoutTime) => set({ workoutTime })} />
        <Stepper label="Warmup" value={`${p.warmupMinutes} min`} onMinus={() => set({ warmupMinutes: Math.max(5, p.warmupMinutes - 1) })} onPlus={() => set({ warmupMinutes: Math.min(15, p.warmupMinutes + 1) })} />
      </Section>
      <Section title="Your day" gap={0}>
        {([['wakeTime', 'Wake up'], ['breakfastTime', 'Breakfast'], ['lunchTime', 'Lunch'], ['afternoonTime', 'Afternoon check-in'], ['dinnerTime', 'Dinner'], ['sweetTime', 'Something sweet'], ['eveningTime', 'Evening check-in'], ['bedTime', 'Bedtime']] as const).map(([key, label]) => <TimeRow key={key} label={label} value={p[key]} onChange={(v) => set({ [key]: v })} />)}
      </Section>
      <Section title="Your gym">
        <SavedField label="Name" initial={p.gymName} onSave={(text) => set({ gymName: text.trim() })} />
        <Txt v="small" color="muted">Pick the machines it has, or leave them all off to keep everything available.</Txt>
        <MultiChoices options={EQUIPMENT.map((e) => ({ id: e, label: e.replace(/ machine$/, '') }))} value={p.equipment} onChange={(equipment) => set({ equipment })} />
      </Section>
    </Page>
  );
}
