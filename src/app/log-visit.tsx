import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Choices, Page, Section, Stepper } from '../components/ui';
import { addDays, relativeDay } from '../domain/dates';
import { useApp } from '../state/app';

const KINDS = ['Gym visit', 'Cardio', 'Swim', 'Class', 'Physical therapy', 'Walk'].map((id) => ({ id, label: id }));
export default function LogVisit() {
  const { actions, attempt } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const [name, setName] = useState('Gym visit');
  const [minutes, setMinutes] = useState(30);
  const [date, setDate] = useState(today);
  return (
    <Page modal title="Log a visit" subtitle="Any length counts." footer={<Button title="Save" onPress={async () => { if (await attempt(() => actions.logVisit({ date, minutes, name }))) router.back(); }} />}>
      <Section><Choices options={KINDS} value={name} onChange={setName} /></Section>
      <Section gap={0}>
        <Stepper label="Minutes" value={String(minutes)} onMinus={() => setMinutes(Math.max(5, minutes - 5))} onPlus={() => setMinutes(Math.min(240, minutes + 5))} />
        <Stepper label="Day" value={relativeDay(date, today)} onMinus={() => setDate(addDays(date, -1))} onPlus={() => date < today && setDate(addDays(date, 1))} />
      </Section>
    </Page>
  );
}
