import { useState } from 'react';
import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, Field, LinkText, Page, Row, Section, Segments } from '../components/ui';
import { formatDate } from '../domain/dates';
import { milestoneTitle } from '../domain/milestones';
import { parseWeight, weightUnit } from '../domain/units';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';

export default function Milestones() {
  const { c } = useTheme();
  const { s, actions, attempt } = useApp();
  const { units, hideWeight } = sel.prefs(s);
  const [kind, setKind] = useState<'personal' | 'weight'>('personal');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const visible = s.milestones.filter((m) => !(hideWeight && m.kind.startsWith('weight')));
  const done = visible.filter((m) => m.achievedOn).sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!));
  const next = visible.filter((m) => !m.achievedOn);
  const add = async () => {
    if (!text.trim()) { setError(kind === 'weight' ? 'Enter a weight.' : 'Write what it is.'); return; }
    let kg: number | null = null;
    if (kind === 'weight') { const r = parseWeight(text, units); if ('error' in r) { setError(r.error); return; } kg = r.kg; }
    if (await attempt(() => actions.addMilestone(kind === 'weight' ? '' : text, kg))) setText('');
  };
  return (
    <Page title="Milestones" subtitle="Once it’s yours, it stays yours.">
      {done.length > 0 && <Section title="Reached" gap={0}>{done.map((m) => <Row key={m.id} title={milestoneTitle(m, units)} value={formatDate(m.achievedOn!, 'short')} right={<Check size={20} color={c.accentText} strokeWidth={3} />} />)}</Section>}
      <Section title="Ahead" gap={0}>{next.map((m) => <Row key={m.id} title={milestoneTitle(m, units)} right={m.userDefined ? <View style={{ flexDirection: 'row', gap: space.m }}>{m.kind === 'personal' && <LinkText title="Did it" onPress={() => attempt(() => actions.completeMilestone(m))} />}<LinkText title="Remove" onPress={() => attempt(() => actions.deleteMilestone(m.id))} /></View> : undefined} />)}</Section>
      <Section title="Add your own">
        {!hideWeight && <Segments options={[{ id: 'personal', label: 'Anything' }, { id: 'weight', label: 'A weight' }]} value={kind} onChange={(k) => { setKind(k); setText(''); setError(null); }} />}
        <Field label={kind === 'weight' ? 'Weight to reach' : 'What would feel good?'} value={text} onChangeText={(v) => { setText(v); setError(null); }} suffix={kind === 'weight' ? weightUnit(units) : undefined} keyboardType={kind === 'weight' ? 'decimal-pad' : 'default'} placeholder={kind === 'weight' ? undefined : 'Walk the whole park loop'} error={error} />
        <Button kind="secondary" title="Add milestone" onPress={add} />
      </Section>
    </Page>
  );
}
