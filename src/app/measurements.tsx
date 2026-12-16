import { useState } from 'react';
import { Button, Choices, Field, LinkText, Page, Row, Section } from '../components/ui';
import { formatDate } from '../domain/dates';
import { formatNumber, fromDisplayLength, toDisplayLength } from '../domain/units';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';

const SITES = ['Waist', 'Hips', 'Chest', 'Neck', 'Upper arm', 'Thigh'].map((id) => ({ id, label: id }));
export default function Measurements() {
  const { s, actions, attempt } = useApp();
  const { units } = sel.prefs(s);
  const unit = units === 'metric' ? 'cm' : 'in';
  const [site, setSite] = useState('Waist');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rows = s.measurements.filter((m) => m.site === site).sort((a, b) => b.date.localeCompare(a.date));
  const save = async () => {
    const cm = fromDisplayLength(Number(text.replace(',', '.')), units);
    if (!(cm >= 10 && cm <= 400)) { setError('Enter the measurement as a number.'); return; }
    if (await attempt(() => actions.addMeasurement(site, cm))) setText('');
  };
  return (
    <Page title="Measurements" subtitle="Optional. Sometimes these move when the scale doesn’t.">
      <Section><Choices options={SITES} value={site} onChange={setSite} /><Field label={site} suffix={unit} value={text} onChangeText={(v) => { setText(v); setError(null); }} keyboardType="decimal-pad" error={error} /><Button title="Save" onPress={save} /></Section>
      {rows.length > 0 && <Section title="History" gap={0}>{rows.map((m) => <Row key={m.id} title={`${formatNumber(toDisplayLength(m.cm, units))} ${unit}`} detail={formatDate(m.date, 'medium')} right={<LinkText title="Delete" onPress={async () => { if (await confirm('Delete this measurement?', 'It will be removed from your history.', 'Delete', true)) void attempt(() => actions.deleteMeasurement(m.id)); }} />} />)}</Section>}
    </Page>
  );
}
