import { View } from 'react-native';
import { HealthQuestions } from '../components/healthForm';
import { Button, SavedField, MultiChoices, Page, Panel, Section, Stepper, ToggleRow, Txt } from '../components/ui';
import { activeHold, saunaAvailable } from '../domain/safety';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Health() {
  const { s, actions, attempt } = useApp();
  const h = sel.health(s);
  const hold = activeHold([...s.holds]);
  const set = (p: Partial<typeof h>) => { void attempt(() => actions.updateHealth(p)); };
  const sauna = async (on: boolean) => {
    if (on && !(await confirm('Has a clinician okayed sauna use?', 'Heat affects your heart and blood pressure. Only turn this on if a clinician has cleared you for heat and agreed on a length of time.', 'Yes, cleared'))) return;
    set({ saunaCleared: on });
  };
  return (
    <Page title="Health and safety" subtitle="This shapes what FitBritt suggests. It stays on this phone.">
      {hold && <Panel style={{ marginTop: space.l }}>
        <Txt v="title">Exercise is on pause</Txt><Txt color="muted">You stopped because of {hold.symptom.toLowerCase()}. Turn workouts back on once you’ve checked with a clinician and feel well.</Txt>
        <Button kind="secondary" title="I’ve been checked and feel well" onPress={async () => { if (await confirm('Turn workouts back on?', 'FitBritt can’t tell whether it’s safe. Please go by what your clinician told you.', 'Turn on')) void attempt(() => actions.clearHold()); }} />
      </Panel>}
      <Section><HealthQuestions h={h} set={set} /></Section>
      <Section title="From your clinician"><SavedField label="Limits and notes" initial={h.clinicianNotes} multiline onSave={(text) => set({ clinicianNotes: text.trim() })} />
        <Txt v="strong">Exercises ruled out</Txt><MultiChoices options={sel.library(s).map((e) => ({ id: e.id, label: e.name }))} value={h.blockedExercises} onChange={(blockedExercises) => set({ blockedExercises })} /></Section>
      <Section title="Workouts" gap={0}>
        <ToggleRow title="Only track my visits" detail="No exercise suggestions at all." value={h.trackOnly} onChange={(trackOnly) => set({ trackOnly })} />
        <ToggleRow title="Suggest reviewing heavier weights" detail="After three comfortable sessions, and only if your trainer or clinician is fine with it. You always decide." value={h.progressionApproved} onChange={(progressionApproved) => set({ progressionApproved })} />
        <ToggleRow title="Sauna" detail="Off until a clinician clears you for heat. It’s for relaxing, not weight loss." value={h.saunaCleared} onChange={sauna} last />
        {h.saunaCleared && <View><Stepper label="Agreed length" value={`${h.saunaMinutes} min`} onMinus={() => set({ saunaMinutes: Math.max(5, h.saunaMinutes - 1) })} onPlus={() => set({ saunaMinutes: Math.min(15, h.saunaMinutes + 1) })} />{!saunaAvailable(h, hold) && <Txt v="small" color="warmText">Sauna stays hidden until exercise clearance is sorted out too.</Txt>}</View>}
      </Section>
    </Page>
  );
}
