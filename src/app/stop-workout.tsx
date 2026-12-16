import { useLocalSearchParams, useRouter } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Page, Row, Txt, goBack } from '../components/ui';
import { EMERGENCY_STEPS, PAIN_STEPS, SYMPTOMS, type Symptom } from '../domain/safety';
import { useApp } from '../state/app';
import { space } from '../theme';

export default function StopWorkout() {
  const params = useLocalSearchParams<{ symptom?: string }>();
  const { actions, attempt } = useApp();
  const router = useRouter();
  const [chosen, setChosen] = useState<Symptom | null>(null);
  // The workout ends and is saved the moment a symptom is picked. Nothing else to confirm.
  const choose = (x: Symptom) => { setChosen(x); void attempt(() => actions.stopForSymptom(x.label)); };
  if (!chosen) {
    const first = params.symptom === 'pain' ? [...SYMPTOMS].reverse() : SYMPTOMS;
    return (
      <Page modal full title="Stop and rest." subtitle="What are you feeling? Tapping one ends your workout and saves it." footer={<Button kind="quiet" title="Go back. I’m okay" onPress={() => goBack()} />}>
        <View style={{ marginTop: space.xl, gap: space.s }}>
          {first.map((x) => <Button key={x.id} big kind="secondary" title={x.label} onPress={() => choose(x)} />)}
          <Button kind="warm" icon={Phone} title="Call 911" onPress={() => Linking.openURL('tel:911')} style={{ marginTop: space.m }} />
        </View>
      </Page>
    );
  }
  const steps = chosen.emergency ? EMERGENCY_STEPS : PAIN_STEPS;
  return (
    <Page modal full title={chosen.emergency ? 'Stop. Get help if you need it.' : 'Stop and let it settle.'} footer={<>
      <Button big kind="warm" icon={Phone} title="Call 911" onPress={() => Linking.openURL('tel:911')} />
      <Button kind="secondary" title="Close" onPress={() => router.dismissTo('/')} />
    </>}>
      <View style={{ marginTop: space.l }}>{steps.map((x, i) => <Row key={i} title={x} last={i === steps.length - 1} />)}</View>
      <Txt color="muted" style={{ marginTop: space.l }}>Your workout is saved. Exercise reminders are off until you turn them back on in Health and safety, after you’ve checked with a clinician. FitBritt can’t tell you what’s causing this.</Txt>
    </Page>
  );
}
