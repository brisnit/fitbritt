import { useLocalSearchParams, useRouter } from 'expo-router';
import { Page, Row, Section } from '../components/ui';
import { checkExercise } from '../domain/safety';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';

export default function Exercises() {
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const { s } = useApp();
  const router = useRouter();
  const all = sel.library(s);
  return (
    <Page title={pick ? 'Which machine?' : 'Exercises'} subtitle={pick ? 'Choose what it’s for.' : 'Machines first, with a swap for each one.'}>
      {([['upper', 'Upper body'], ['lower', 'Lower body'], ['core', 'Core']] as const).map(([region, title]) => (
        <Section key={region} title={title} gap={0}>
          {all.filter((e) => e.region === region).map((e, i, list) => {
            const check = checkExercise(e, sel.health(s), sel.prefs(s).equipment);
            return <Row key={e.id} title={e.name} detail={check.level === 'ok' ? `Works your ${e.primary.join(' and ')}` : check.reasons[0]} last={i === list.length - 1} onPress={() => (pick ? router.replace(`/machine?exerciseId=${e.id}`) : router.push(`/exercise/${e.id}`))} />;
          })}
        </Section>
      ))}
    </Page>
  );
}
