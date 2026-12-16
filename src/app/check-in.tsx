import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Field, Page, Section, goBack } from '../components/ui';
import type { CheckInKind, MoodLevel } from '../domain/types';
import { useApp } from '../state/app';
import { space } from '../theme';

const COPY: Record<CheckInKind, { title: string; sub: string }> = {
  morning: { title: 'How are you starting today?', sub: 'There’s no wrong answer. It helps shape the day.' },
  afternoon: { title: 'How’s the afternoon going?', sub: 'A quick pause. That’s all this is.' },
  evening: { title: 'How did today go?', sub: 'Twenty seconds, then you’re done.' },
};
const MOODS: { id: MoodLevel; label: string }[] = [{ id: 'good', label: 'Good' }, { id: 'okay', label: 'Okay' }, { id: 'low', label: 'A bit low' }, { id: 'rough', label: 'Rough' }];

export default function CheckIn() {
  const params = useLocalSearchParams<{ kind?: CheckInKind }>();
  const kind = params.kind && COPY[params.kind] ? params.kind : 'evening';
  const { actions, attempt } = useApp();
  const router = useRouter();
  const [mood, setMood] = useState<MoodLevel | null>(null);
  const [note, setNote] = useState('');
  const save = async () => {
    if (!(await attempt(() => actions.checkIn(kind, mood, note.trim())))) return;
    if (mood === 'rough' && kind !== 'evening') router.replace('/rough-day'); else goBack();
  };
  return (
    <Page modal title={COPY[kind].title} subtitle={COPY[kind].sub} footer={<Button title="Done" onPress={save} />}>
      <View style={{ marginTop: space.xl }}><Choices options={MOODS} value={mood} onChange={setMood} /></View>
      <Section><Field label="Anything to remember? (optional)" value={note} onChangeText={setNote} multiline placeholder="One good thing, or one thing that was hard" /></Section>
    </Page>
  );
}
