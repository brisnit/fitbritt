import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { BodyMap } from '../../components/bodyMap';
import { Button, Page, Panel, Row, Section, Txt } from '../../components/ui';
import { checkExercise } from '../../domain/safety';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space } from '../../theme';

const List = ({ items }: { items: string[] }) => <View style={{ gap: space.m }}>{items.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: space.m }}><Txt v="strong" color="muted" style={{ width: 18 }}>{i + 1}</Txt><Txt style={{ flex: 1 }}>{x}</Txt></View>)}</View>;

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const ex = sel.exerciseById(s, id);
  if (!ex) return <Page title="Exercise not found">{null}</Page>;
  const h = sel.health(s);
  const check = checkExercise(ex, h, sel.prefs(s).equipment);
  const blocked = h.blockedExercises.includes(ex.id);
  return (
    <Page title={ex.name} subtitle={ex.machine}>
      {check.level !== 'ok' && <Panel style={{ marginTop: space.l }}>{check.reasons.map((r) => <Txt key={r} color="warmText" v="strong">{r}</Txt>)}</Panel>}
      <View style={{ marginTop: space.xl }}><BodyMap primary={ex.primary} secondary={ex.secondary} /></View>
      <Txt center color="muted" style={{ marginTop: space.m }}>Works your {ex.primary.join(' and ')}{ex.secondary.length ? `, with help from your ${ex.secondary.join(' and ')}` : ''}.</Txt>
      <Section title="Set up"><List items={ex.setup} /></Section>
      <Section title="Seat"><Txt>{ex.seat}</Txt></Section>
      <Section title="Move"><List items={ex.cues} /></Section>
      <Section title="Breathe"><Txt>{ex.breathing}</Txt></Section>
      <Section title="Watch out for">{ex.mistakes.map((x) => <Txt key={x}>{x}</Txt>)}</Section>
      <Section title="Stay safe">{[...ex.safety, ex.capacity].map((x) => <Txt key={x}>{x}</Txt>)}<Txt color="muted">Stop if you feel pain, chest discomfort, dizziness or unusual shortness of breath.</Txt></Section>
      <Section title="Swap it for" gap={0}>{ex.alternatives.map((a, i) => { const alt = sel.exerciseById(s, a); return alt && <Row key={a} title={alt.name} detail={alt.seated ? 'Seated' : 'Standing'} onPress={() => router.push(`/exercise/${a}`)} last={i === ex.alternatives.length - 1} />; })}</Section>
      <View style={{ marginTop: space.xl, gap: space.s }}>
        <Button kind="secondary" title="Set up this machine" onPress={() => router.push(`/machine?exerciseId=${ex.id}`)} />
        <Button kind="quiet" title={blocked ? 'My clinician says this one’s okay' : 'My clinician ruled this out'} onPress={() => attempt(() => actions.updateHealth({ blockedExercises: blocked ? h.blockedExercises.filter((x) => x !== ex.id) : [...h.blockedExercises, ex.id] }))} />
      </View>
    </Page>
  );
}
