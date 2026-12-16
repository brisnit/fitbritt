import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Page, Row, Section } from '../components/ui';
import { formatDate, toKey } from '../domain/dates';
import { useApp } from '../state/app';

const SOURCE = { self: 'You set it', professional: 'Set with a professional', increase: 'You went up', decrease: 'You went lighter' };
export default function MachineHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s } = useApp();
  const router = useRouter();
  const m = s.machines.find((x) => x.id === id);
  const weights = s.workingWeights.filter((w) => w.machineId === id).sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt));
  const results = s.results.filter((r) => r.machineId === id && !r.skipped).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page title={m?.name ?? 'Machine'} subtitle="Only this machine. Numbers from others aren’t comparable." footer={<Button kind="secondary" title="Edit machine" onPress={() => router.push(`/machine?id=${id}`)} />}>
      <Section title="Working weight" gap={0}>{weights.map((w) => <Row key={w.id} title={`${w.load} ${w.unit}`} detail={SOURCE[w.source]} value={formatDate(toKey(new Date(w.confirmedAt)), 'short')} />)}</Section>
      <Section title="Sessions" gap={0}>{results.map((r) => <Row key={r.id} title={formatDate(r.date, 'medium')} detail={`${r.completedSets} of ${r.plannedSets} sets${r.feel ? `, ${r.feel}` : ''}`} value={`${r.load ?? ''} ${r.unit}`} />)}</Section>
    </Page>
  );
}
