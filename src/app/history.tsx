import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Empty, Page, Row, Txt, goBack } from '../components/ui';
import { formatDate } from '../domain/dates';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function History() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const session = s.sessions.find((x) => x.id === id);
  if (session) {
    const results = s.results.filter((r) => r.sessionId === session.id);
    return (
      <Page title={session.name} subtitle={[formatDate(session.date), session.minutes && `${session.minutes} minutes`, session.saunaMinutes && `${session.saunaMinutes} in the sauna`].filter(Boolean).join(', ')}>
        <View style={{ marginTop: space.l }}>
          {results.map((r) => {
            const sets = s.sets.filter((x) => x.sessionId === session.id && x.exerciseId === r.exerciseId);
            return <Row key={r.id} title={sel.exerciseById(s, r.exerciseId)?.name ?? 'Exercise'} detail={r.skipped ? 'Skipped' : sets.length ? sets.map((x) => `${x.load ?? ''} × ${x.reps}`).join(', ') : `${r.completedSets} sets at ${r.load} ${r.unit}`} value={r.feel ? r.feel[0].toUpperCase() + r.feel.slice(1) : undefined} />;
          })}
          {!results.length && <Txt color="muted">You showed up. That’s the whole entry.</Txt>}
          {session.stopReason && <Txt color="muted" style={{ marginTop: space.m }}>Stopped because of {session.stopReason.toLowerCase()}.</Txt>}
        </View>
        <Button style={{ marginTop: space.xl }} kind="secondary" title="Edit this workout" onPress={() => router.push(`/log-visit?id=${session.id}`)} />
        <Button style={{ marginTop: space.s }} kind="quiet" title="Delete this entry" onPress={async () => { if (await confirm('Delete this entry?', 'It will be removed from your history.', 'Delete', true) && await attempt(() => actions.deleteSession(session.id))) goBack(); }} />
      </Page>
    );
  }
  const all = s.sessions.filter((x) => x.status !== 'active').sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt));
  return (
    <Page title="Gym history">
      <View style={{ marginTop: space.l }}>
        {all.map((x, i) => <Row key={x.id} title={x.name} detail={formatDate(x.date, 'medium')} value={x.minutes ? `${x.minutes} min` : undefined} onPress={() => router.push(`/history?id=${x.id}`)} last={i === all.length - 1} />)}
        {!all.length && <Empty title="Nothing here yet" body="Your first visit will start the list." />}
      </View>
    </Page>
  );
}
