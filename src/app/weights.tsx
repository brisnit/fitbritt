import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Page, Row } from '../components/ui';
import { formatDate } from '../domain/dates';
import { formatWeight } from '../domain/units';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Weights() {
  const { s } = useApp();
  const router = useRouter();
  const { units } = sel.prefs(s);
  const all = [...s.weights].sort((a, b) => b.date.localeCompare(a.date) || b.loggedAt.localeCompare(a.loggedAt));
  return <Page title="Every weigh-in" subtitle="Tap one to edit or delete it." footer={<Button title="Log weight" onPress={() => router.push('/log-weight')} />}><View style={{ marginTop: space.l }}>{all.map((w) => <Row key={w.id} title={formatDate(w.date, 'medium')} value={formatWeight(w.kg, units)} onPress={() => router.push(`/log-weight?id=${w.id}`)} />)}</View></Page>;
}
