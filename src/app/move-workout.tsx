import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Page, goBack } from '../components/ui';
import { formatDate } from '../domain/dates';
import { moveOptions } from '../domain/workoutSchedule';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function MoveWorkout() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const date = actions.todayKey();
  const go = (work: () => Promise<unknown>) => attempt(async () => { await work(); goBack(); });
  return (
    <Page modal title="Not today? That’s fine." subtitle="One workout doesn’t change your progress. Pick what fits.">
      <View style={{ marginTop: space.xl, gap: space.s }}>
        {sel.gate(s).mode === 'open' && <Button title="Do a short version instead" onPress={() => router.replace('/workout?mode=short')} />}
        {moveOptions(date, sel.prefs(s).workoutDays, [...s.moves]).map((d) => <Button key={d} kind="secondary" title={`Move it to ${formatDate(d)}`} onPress={() => go(() => actions.moveWorkout(date, d))} />)}
        <Button kind="quiet" title="Just rest today" onPress={() => go(() => actions.moveWorkout(date, null))} />
      </View>
    </Page>
  );
}
