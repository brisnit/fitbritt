import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Empty, Page, Row } from '../components/ui';
import { strengthByMachine } from '../domain/progression';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Machines() {
  const { s } = useApp();
  const router = useRouter();
  const machines = s.machines.filter((m) => !m.archived).sort((a, b) => a.name.localeCompare(b.name));
  const strength = strengthByMachine([...s.workingWeights], [...s.results]);
  return (
    <Page title="My machines" subtitle="Each machine keeps its own weight. Two that look alike can feel very different." footer={<Button title="Add a machine" onPress={() => router.push('/exercises?pick=1')} />}>
      <View style={{ marginTop: space.l }}>
        {machines.map((m, i) => {
          const plan = sel.loadPlanFor(s, m.id);
          const seat = sel.settingsFor(s, m.id)?.seat;
          const n = strength.find((x) => x.machineId === m.id)?.sessions ?? 0;
          return <Row key={m.id} title={m.name} detail={[m.gym, seat && `Seat ${seat}`, n && `${n} ${n === 1 ? 'session' : 'sessions'}`].filter(Boolean).join(', ')} value={plan?.load ? `${plan.load} ${plan.unit}` : 'No weight yet'} onPress={() => router.push(`/machine?id=${m.id}`)} last={i === machines.length - 1} />;
        })}
        {!machines.length && <Empty title="None saved yet" body="You can set one up here, or the first time you reach it in a workout." />}
      </View>
    </Page>
  );
}
