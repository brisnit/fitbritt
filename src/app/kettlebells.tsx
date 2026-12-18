import { useRouter } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Field, IconButton, Page, Panel, Row, Section, ToggleRow, Txt } from '../components/ui';
import type { LoadUnit, OwnedWeight } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Kettlebells() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const owned = sel.prefs(s).kettlebells;
  const [only, setOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const [load, setLoad] = useState('');
  const [unit, setUnit] = useState<LoadUnit>(sel.prefs(s).units === 'metric' ? 'kg' : 'lb');
  const [count, setCount] = useState(1);
  const all = sel.collections(s);
  const list = all.filter((c) => c.group === 'kettlebell' || c.items.some((i) => sel.exerciseById(s, i.exerciseId)?.equipment === 'Kettlebell'));
  const shown = only ? list.filter((c) => sel.collectionFit(s, c).owned) : list;
  const mine = all.filter((c) => c.group === 'mine' && !list.includes(c));

  const save = (next: OwnedWeight[]) => attempt(() => actions.updatePrefs({ kettlebells: [...next].sort((a, b) => (a.unit === b.unit ? a.load - b.load : a.unit.localeCompare(b.unit))) }));
  const add = () => {
    const v = Number(load.replace(',', '.'));
    if (!(v > 0 && v < 200)) return;
    const same = owned.find((k) => k.load === v && k.unit === unit);
    void save(same ? owned.map((k) => (k === same ? { ...k, count: Math.min(2, k.count + count) } : k)) : [...owned, { load: v, unit, count }]);
    setLoad(''); setAdding(false);
  };

  return (
    <Page title="Kettlebell workouts" subtitle="Steady sets with rest, at home or as part of a gym visit. You choose every weight.">
      <Section title="My kettlebells" gap={space.s}>
        {owned.length ? owned.map((k) => (
          <View key={`${k.load}${k.unit}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt v="strong">{k.count === 2 ? `Two ${k.load} ${k.unit} kettlebells` : `${k.load} ${k.unit} kettlebell`}</Txt>
            <IconButton icon={X} label={`Remove ${k.load} ${k.unit}`} onPress={() => save(owned.filter((x) => x !== k))} />
          </View>
        )) : <Txt color="muted">Add the kettlebells you have, and FitBritt will show which workouts fit them.</Txt>}
        {adding ? (
          <Panel>
            <Field label="Weight of one kettlebell" value={load} onChangeText={setLoad} keyboardType="decimal-pad" suffix={unit} />
            <Choices<LoadUnit> options={[{ id: 'kg', label: 'Kilograms' }, { id: 'lb', label: 'Pounds' }]} value={unit} onChange={setUnit} />
            <Choices<number> options={[{ id: 1, label: 'I have one' }, { id: 2, label: 'I have a pair' }]} value={count} onChange={setCount} />
            <Button title="Add" disabled={!(Number(load.replace(',', '.')) > 0)} onPress={add} />
          </Panel>
        ) : <Button kind="secondary" icon={Plus} title="Add a kettlebell" onPress={() => setAdding(true)} />}
      </Section>

      <Section title="Collections" gap={0}>
        <ToggleRow title="Fits my kettlebells" value={only} onChange={setOnly} detail={owned.length ? undefined : 'Add your kettlebells above first.'} />
        {shown.map((c, i) => {
          const f = sel.collectionFit(s, c);
          const note = [c.minutes ? `About ${c.minutes} min` : null, `${c.items.length} exercises`, f.needsTwo ? 'Needs two bells' : null, f.outside ? `${f.outside} set aside for your range` : null, sel.isEdited(s, c.id) ? 'Edited' : null];
          return <Row key={c.id} title={c.name} detail={`${c.focus}. ${note.filter(Boolean).join(' · ')}`} onPress={() => router.push(`/collection/${c.id}`)} last={i === shown.length - 1} />;
        })}
        {!shown.length && <Txt color="muted">None fit the kettlebells you’ve added yet.</Txt>}
      </Section>

      <Section title="My collections" gap={0}>
        {mine.map((c, i) => <Row key={c.id} title={c.name} detail={`${c.items.length} exercises`} onPress={() => router.push(`/collection/${c.id}`)} last={i === mine.length - 1} />)}
        <Button kind="secondary" icon={Plus} title="Make my own collection" onPress={() => router.push('/collection/new')} />
      </Section>

      <Txt v="small" color="muted" style={{ marginTop: space.xl }}>Swings, cleans and Turkish get-ups are in the library but never added automatically. Choose a weight you already use with good control; FitBritt never picks one from your body weight, age or anything else.</Txt>
    </Page>
  );
}
