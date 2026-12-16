import { useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, SavedField, IconButton, Page, Row, Section, Stepper, Txt } from '../../components/ui';
import { checkExercise } from '../../domain/safety';
import type { TemplateItem } from '../../domain/types';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space, useTheme } from '../../theme';

export default function EditTemplate() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const t = s.templates.find((x) => x.id === id);
  const [adding, setAdding] = useState(false);
  if (!t) return <Page title="Workout not found">{null}</Page>;
  const save = (items: TemplateItem[]) => attempt(() => actions.saveTemplate({ ...t, items }));
  const patch = (i: number, p: Partial<TemplateItem>) => save(t.items.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const next = [...t.items]; const [x] = next.splice(i, 1); next.splice(i + d, 0, x); void save(next); };
  const sets = t.items.reduce((n, x) => n + x.sets, 0);
  const options = sel.library(s).filter((e) => !t.items.some((x) => x.exerciseId === e.id) && checkExercise(e, sel.health(s), sel.prefs(s).equipment).level !== 'blocked');
  return (
    <Page title={t.name} subtitle={`${sets} sets, about ${Math.round(sets * 2.4 + 20)} minutes with a warmup and cooldown.`}>
      <View style={{ marginTop: space.l }}><SavedField label="Focus" initial={t.focus} onSave={(text) => { const focus = text.trim(); if (focus) void attempt(() => actions.saveTemplate({ ...t, focus })); }} /></View>
      {t.items.map((item, i) => (
        <View key={item.exerciseId} style={{ paddingVertical: space.l, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt v="heading" style={{ flex: 1 }}>{sel.exerciseById(s, item.exerciseId)?.name}</Txt>
            {i > 0 && <IconButton icon={ArrowUp} label="Move up" onPress={() => move(i, -1)} />}
            {i < t.items.length - 1 && <IconButton icon={ArrowDown} label="Move down" onPress={() => move(i, 1)} />}
            {t.items.length > 1 && <IconButton icon={Trash2} label="Remove" color="muted" onPress={() => save(t.items.filter((_, n) => n !== i))} />}
          </View>
          <Stepper label="Sets" value={String(item.sets)} onMinus={() => item.sets > 1 && patch(i, { sets: item.sets - 1 })} onPlus={() => item.sets < 5 && patch(i, { sets: item.sets + 1 })} />
          <Stepper label="Reps" value={String(item.reps)} onMinus={() => item.reps > 5 && patch(i, { reps: item.reps - 1 })} onPlus={() => item.reps < 20 && patch(i, { reps: item.reps + 1 })} />
          <Stepper label="Rest" value={`${item.restSec}s`} onMinus={() => item.restSec > 30 && patch(i, { restSec: item.restSec - 15 })} onPlus={() => item.restSec < 300 && patch(i, { restSec: item.restSec + 15 })} />
        </View>
      ))}
      {adding ? <Section title="Add an exercise" gap={0}>{options.map((e) => <Row key={e.id} title={e.name} detail={`Works your ${e.primary.join(' and ')}`} onPress={() => { setAdding(false); void save([...t.items, { exerciseId: e.id, sets: 3, reps: 10, restSec: 90 }]); }} />)}</Section>
        : t.items.length < 8 && <Button style={{ marginTop: space.xl }} kind="secondary" title="Add an exercise" onPress={() => setAdding(true)} />}
    </Page>
  );
}
