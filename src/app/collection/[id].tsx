import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowUp, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { hasDemo } from '../../components/demo';
import { measureWord } from '../../components/exerciseBits';
import { Button, Field, IconButton, LinkText, Page, Panel, Row, Section, Stepper, Txt, goBack } from '../../components/ui';
import { measureOf } from '../../domain/library';
import type { TemplateItem, WorkoutCollection } from '../../domain/types';
import { confirm, useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space } from '../../theme';

const BLANK: WorkoutCollection = { id: '', name: '', focus: '', group: 'mine', minutes: null, items: [], createdAt: '' };

/** One collection: start it, add it to a gym workout, or edit it. Built-in ones can always be reset. */
export default function Collection() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const fresh = id === 'new';
  const saved = fresh ? BLANK : sel.collectionById(s, id);
  const [draft, setDraft] = useState<WorkoutCollection | null>(fresh ? BLANK : null);
  const [q, setQ] = useState('');
  const [into, setInto] = useState(false);
  if (!saved) return <Page title="Collection not found"><Txt color="muted">It may have been removed.</Txt></Page>;
  const c = draft ?? saved;
  const editing = !!draft;
  const builtIn = sel.isEdited(s, saved.id) || (!fresh && saved.group === 'kettlebell' && !s.collections.some((x) => x.id === saved.id));
  const fit = sel.collectionFit(s, c);
  const items = (f: (x: TemplateItem[]) => TemplateItem[]) => setDraft({ ...c, items: f(c.items) });
  const matches = q.trim() ? sel.library(s).filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()) && !c.items.some((i) => i.exerciseId === e.id)).slice(0, 8) : [];

  const start = () => attempt(async () => { await actions.startWorkout('full', undefined, { name: c.name, items: c.items, warmup: false }); router.replace('/session'); });
  const save = () => attempt(async () => {
    const newId = await actions.saveCollection({ id: fresh ? undefined : c.id, name: c.name, focus: c.focus, group: c.group, minutes: c.minutes, items: c.items });
    setDraft(null);
    if (fresh) router.replace(`/collection/${newId}`);
  });
  const addTo = (templateId: string) => attempt(async () => { await actions.addToTemplate(templateId, c.items); setInto(false); goBack(); });

  return (
    <Page title={editing ? (fresh ? 'New collection' : 'Edit collection') : c.name} subtitle={editing ? undefined : c.focus}
      footer={editing ? <><Button title="Save" onPress={save} /><Button kind="quiet" title="Cancel" onPress={() => (fresh ? goBack() : setDraft(null))} /></>
        : <><Button big title="Start this session" onPress={start} /><Button kind="secondary" title="Add to a gym workout" onPress={() => setInto(!into)} /></>}>
      {editing && <>
        <Field label="Name" value={c.name} onChangeText={(name) => setDraft({ ...c, name })} />
        <Field label="What it’s for" value={c.focus} onChangeText={(focus) => setDraft({ ...c, focus })} />
      </>}
      {!editing && <Txt v="small" color="muted" style={{ marginTop: space.m }}>
        {[c.minutes ? `About ${c.minutes} minutes.` : null, fit.needsTwo ? 'Uses two kettlebells for some moves.' : null, fit.outside ? `${fit.outside} ${fit.outside === 1 ? 'exercise is' : 'exercises are'} outside your range and will be swapped or left out.` : null].filter(Boolean).join(' ')}
      </Txt>}
      {into && !editing && (
        <Panel style={{ marginTop: space.m }}>
          <Txt v="heading">Add these to which workout?</Txt>
          {[...s.templates].sort((a, b) => a.position - b.position).map((t, i, l) => <Row key={t.id} title={t.name} detail={`${t.focus}. ${t.items.length} of 10 exercises`} onPress={() => addTo(t.id)} last={i === l.length - 1} />)}
        </Panel>
      )}

      <Section title="Exercises" gap={0}>
        {c.items.map((it, i) => {
          const e = sel.exerciseById(s, it.exerciseId);
          if (!e) return null;
          const check = sel.check(s, e);
          const what = `${it.sets} × ${measureWord(measureOf(e), it.reps)}`;
          if (!editing) return <Row key={it.exerciseId} title={e.name} detail={check.level === 'blocked' ? check.reasons[0] : [what, hasDemo(e.id) ? 'Video' : null].filter(Boolean).join(' · ')} onPress={() => router.push(`/exercise/${e.id}`)} last={i === c.items.length - 1} />;
          const patch = (p: Partial<TemplateItem>) => items((x) => x.map((y, j) => (j === i ? { ...y, ...p } : y)));
          const max = measureOf(e) === 'seconds' ? 300 : measureOf(e) === 'minutes' ? 60 : 30;
          return (
            <Panel key={it.exerciseId} style={{ marginTop: space.s }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Txt v="strong" style={{ flex: 1 }}>{e.name}</Txt>
                {i > 0 && <IconButton icon={ArrowUp} label={`Move ${e.name} up`} onPress={() => items((x) => { const y = [...x]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; return y; })} />}
                <IconButton icon={X} label={`Remove ${e.name}`} onPress={() => items((x) => x.filter((_, j) => j !== i))} />
              </View>
              <Stepper label="Sets" value={String(it.sets)} onMinus={() => patch({ sets: Math.max(1, it.sets - 1) })} onPlus={() => patch({ sets: Math.min(6, it.sets + 1) })} />
              <Stepper label={measureOf(e) === 'reps' ? 'Reps' : measureOf(e) === 'seconds' ? 'Seconds' : 'Minutes'} value={String(it.reps)}
                onMinus={() => patch({ reps: Math.max(1, it.reps - (measureOf(e) === 'seconds' ? 5 : 1)) })} onPlus={() => patch({ reps: Math.min(max, it.reps + (measureOf(e) === 'seconds' ? 5 : 1)) })} />
            </Panel>
          );
        })}
        {!c.items.length && <Txt color="muted">No exercises yet.</Txt>}
      </Section>

      {editing ? (
        <Section title="Add an exercise">
          <Field label="Search the library" value={q} onChangeText={setQ} placeholder="Kettlebell, row, carry…" autoCorrect={false} />
          {matches.map((e, i) => <Row key={e.id} icon={Plus} title={e.name} detail={sel.check(s, e).level === 'blocked' ? sel.check(s, e).reasons[0] : e.equipment} last={i === matches.length - 1}
            onPress={() => { items((x) => [...x, { exerciseId: e.id, sets: 3, reps: measureOf(e) === 'seconds' ? 30 : measureOf(e) === 'minutes' ? 10 : 8, restSec: 75 }]); setQ(''); }} />)}
        </Section>
      ) : (
        <View style={{ marginTop: space.xl, gap: space.s }}>
          <LinkText title="Edit this collection" onPress={() => setDraft(saved)} />
          {sel.isEdited(s, saved.id) && <LinkText title="Reset to the original" onPress={async () => { if (await confirm('Reset this collection?', 'Your changes to it will be replaced with the original.', 'Reset')) await attempt(() => actions.removeCollection(saved.id)); }} />}
          {!builtIn && saved.group === 'mine' && <LinkText title="Delete this collection" onPress={async () => { if (await confirm('Delete this collection?', 'Your workout history stays.', 'Delete', true) && await attempt(() => actions.removeCollection(saved.id))) goBack(); }} />}
        </View>
      )}
    </Page>
  );
}
