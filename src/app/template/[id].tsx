import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, SavedField, IconButton, Page, Stepper, Txt } from '../../components/ui';
import { measureOf } from '../../domain/library';
import type { TemplateItem } from '../../domain/types';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space, useTheme } from '../../theme';

export default function EditTemplate() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const t = s.templates.find((x) => x.id === id);
  const router = useRouter();
  if (!t) return <Page title="Workout not found">{null}</Page>;
  const save = (items: TemplateItem[]) => attempt(() => actions.saveTemplate({ ...t, items }));
  const patch = (i: number, p: Partial<TemplateItem>) => save(t.items.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const next = [...t.items]; const [x] = next.splice(i, 1); next.splice(i + d, 0, x); void save(next); };
  const sets = t.items.reduce((n, x) => n + x.sets, 0);
  return (
    <Page title={t.name} subtitle={`${sets} sets, about ${Math.round(sets * 2.4 + 20)} minutes with a warmup and cooldown.`}>
      <View style={{ marginTop: space.l }}><SavedField label="Focus" initial={t.focus} onSave={(text) => { const focus = text.trim(); if (focus) void attempt(() => actions.saveTemplate({ ...t, focus })); }} /></View>
      {t.items.map((item, i) => { const m = sel.exerciseById(s, item.exerciseId); const unit = m ? measureOf(m) : 'reps'; const step = unit === 'seconds' ? 5 : 1; const [lo, hi] = unit === 'seconds' ? [5, 300] : unit === 'minutes' ? [1, 60] : [5, 20]; return (
        <View key={item.exerciseId} style={{ paddingVertical: space.l, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt v="heading" style={{ flex: 1 }}>{sel.exerciseById(s, item.exerciseId)?.name}</Txt>
            {i > 0 && <IconButton icon={ArrowUp} label="Move up" onPress={() => move(i, -1)} />}
            {i < t.items.length - 1 && <IconButton icon={ArrowDown} label="Move down" onPress={() => move(i, 1)} />}
            {t.items.length > 1 && <IconButton icon={Trash2} label="Remove" color="muted" onPress={() => save(t.items.filter((_, n) => n !== i))} />}
          </View>
          <Stepper label="Sets" value={String(item.sets)} onMinus={() => item.sets > 1 && patch(i, { sets: item.sets - 1 })} onPlus={() => item.sets < 5 && patch(i, { sets: item.sets + 1 })} />
          <Stepper label={unit === 'seconds' ? 'Seconds' : unit === 'minutes' ? 'Minutes' : 'Reps'} value={String(item.reps)} onMinus={() => item.reps - step >= lo && patch(i, { reps: item.reps - step })} onPlus={() => item.reps + step <= hi && patch(i, { reps: item.reps + step })} />
          <Stepper label="Rest" value={`${item.restSec}s`} onMinus={() => item.restSec > 30 && patch(i, { restSec: item.restSec - 15 })} onPlus={() => item.restSec < 300 && patch(i, { restSec: item.restSec + 15 })} />
        </View>
      ); })}
      {t.items.length < 10 ? <Button style={{ marginTop: space.xl }} kind="secondary" title="Add from the exercise library" onPress={() => router.push(`/exercises?to=${t.id}`)} />
        : <Txt v="small" color="muted" style={{ marginTop: space.xl }}>A workout holds up to 10 exercises. Remove one to add another.</Txt>}
    </Page>
  );
}
