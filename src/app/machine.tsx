import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Image as ImageIcon } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Field, LinkText, Page, Section, Txt } from '../components/ui';
import type { LoadUnit, WeightSource } from '../domain/types';
import { deletePhotoFile, photoUri, pickPhoto } from '../services/photos';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space } from '../theme';

const num = (t: string) => { const v = Number(t.replace(',', '.')); return t.trim() && Number.isFinite(v) && v > 0 ? v : null; };

export default function MachineForm() {
  const { id, exerciseId, session, help } = useLocalSearchParams<{ id?: string; exerciseId?: string; session?: string; help?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const machine = s.machines.find((m) => m.id === id);
  const old = id ? sel.settingsFor(s, id) : null;
  const working = id ? sel.loadPlanFor(s, id)?.load ?? null : null;
  const ex = sel.exerciseById(s, machine?.exerciseId ?? exerciseId ?? '');
  const str = (v: number | null | undefined) => (v ? String(v) : '');
  const [f, setF] = useState({
    name: machine?.name ?? ex?.name ?? '', gym: machine?.gym ?? sel.prefs(s).gymName, manufacturer: machine?.manufacturer ?? '', identifier: machine?.identifier ?? '', notes: machine?.notes ?? '',
    seat: old?.seat ?? '', pin: old?.pin ?? '', steps: old ? (old.availableLoads.length ? old.availableLoads.join(', ') : str(old.increment)) : '',
    load: str(working), sets: str(old?.approvedSets), reps: str(old?.approvedReps),
  });
  const [unit, setUnit] = useState<LoadUnit>(old?.unit ?? (sel.prefs(s).units === 'metric' ? 'kg' : 'lb'));
  const [source, setSource] = useState<WeightSource>(old?.recommendedLoad ? 'professional' : 'self');
  const [needsHelp, setNeedsHelp] = useState(old?.needsHelp || help === '1');
  const [photo, setPhoto] = useState(machine?.photo ?? null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setError(null); };
  if (!ex) return <Page title="Machine not found"><Txt color="muted">It may have been removed.</Txt></Page>;

  const save = async () => {
    const load = needsHelp ? null : num(f.load);
    if (!needsHelp && f.load.trim() && load === null) { setError('Enter the weight as a number above zero.'); return; }
    const steps = f.steps.split(',').map((x) => num(x)).filter((x): x is number => x !== null);
    await attempt(async () => {
      const saved = await actions.saveMachine({
        machine: { id, exerciseId: ex.id, name: f.name, gym: f.gym.trim(), manufacturer: f.manufacturer.trim(), identifier: f.identifier.trim(), notes: f.notes.trim(), photo },
        settings: {
          seat: f.seat.trim(), pin: f.pin.trim(), unit, increment: steps.length === 1 ? steps[0] : null, availableLoads: steps.length > 1 ? steps : [],
          recommendedLoad: source === 'professional' ? load : old?.recommendedLoad ?? null, approvedSets: num(f.sets), approvedReps: num(f.reps), needsHelp,
        },
        workingLoad: load, source,
      });
      if (session && sel.activeSession(s)) await actions.dispatch({ type: 'use-machine', machineId: saved, load: load ?? working, unit, ...(num(f.sets) ? { sets: num(f.sets)! } : {}), ...(num(f.reps) ? { reps: num(f.reps)! } : {}) });
      router.back();
    });
  };
  const take = (from: 'camera' | 'library') => attempt(async () => { const next = await pickPhoto(from); if (next) { if (photo && photo !== machine?.photo) deletePhotoFile(photo); setPhoto(next); } });

  return (
    <Page title={machine ? machine.name : ex.name} subtitle={machine ? undefined : 'Set it up once. Next time it’s all here.'} footer={<Button title="Save" onPress={save} />}>
      <Section title="Weight">
        {needsHelp ? <>
          <Txt>Good call. Ask gym staff for a trainer, or check with your clinician or physical therapist. They can watch you move and find a weight that’s right for you.</Txt>
          <Txt color="muted">Save the seat position now if you like. Add the weight once you’ve worked it out together.</Txt>
          <LinkText title="I have a weight now" onPress={() => { setNeedsHelp(false); setSource('professional'); }} />
        </> : <>
          <Field label="Weight you’re comfortable with" value={f.load} onChangeText={set('load')} keyboardType="decimal-pad" suffix={unit} error={error} hint="One you’ve already used with good control. Not your best, just your usual." />
          <Choices<LoadUnit> options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={unit} onChange={setUnit} />
          <Choices<WeightSource> options={[{ id: 'self', label: 'I know it works for me' }, { id: 'professional', label: 'A trainer or clinician set it' }]} value={source} onChange={setSource} />
          <LinkText title="I need help establishing a starting weight" onPress={() => setNeedsHelp(true)} />
        </>}
      </Section>
      <Section title="Setup">
        <View style={{ flexDirection: 'row', gap: space.m }}>
          <View style={{ flex: 1 }}><Field label="Seat position" value={f.seat} onChangeText={set('seat')} /></View>
          <View style={{ flex: 1 }}><Field label="Pin position" value={f.pin} onChangeText={set('pin')} /></View>
        </View>
        <Txt v="small" color="muted">{ex.seat}</Txt>
        <Field label="Weight steps" value={f.steps} onChangeText={set('steps')} keyboardType="numbers-and-punctuation" placeholder="10" hint="The gap between plates, like 10. If they’re uneven, list them: 10, 25, 40." />
      </Section>
      {more ? (
        <Section title="Details">
          <Field label="Machine name" value={f.name} onChangeText={set('name')} />
          <Field label="Gym" value={f.gym} onChangeText={set('gym')} />
          <Field label="Brand" value={f.manufacturer} onChangeText={set('manufacturer')} />
          <Field label="Number or label on the machine" value={f.identifier} onChangeText={set('identifier')} />
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <View style={{ flex: 1 }}><Field label="Approved sets" value={f.sets} onChangeText={set('sets')} keyboardType="number-pad" maxLength={2} /></View>
            <View style={{ flex: 1 }}><Field label="Approved reps" value={f.reps} onChangeText={set('reps')} keyboardType="number-pad" maxLength={2} /></View>
          </View>
          <Field label="Notes" value={f.notes} onChangeText={set('notes')} multiline />
          {photo && <Image source={photoUri(photo)} style={{ height: 200, borderRadius: radius.m }} contentFit="cover" accessibilityLabel="Photo of this machine" />}
          <View style={{ flexDirection: 'row', gap: space.s }}>
            <Button style={{ flex: 1 }} kind="secondary" icon={Camera} title="Take photo" onPress={() => take('camera')} />
            <Button style={{ flex: 1 }} kind="secondary" icon={ImageIcon} title="Choose" onPress={() => take('library')} />
          </View>
        </Section>
      ) : <View style={{ marginTop: space.l }}><LinkText title="Add gym, brand, notes or a photo" onPress={() => setMore(true)} /></View>}
      {machine && !session && <Button style={{ marginTop: space.xl }} kind="quiet" title="Remove this machine" onPress={async () => { if (await confirm('Remove this machine?', 'Your past workouts on it stay in your history.', 'Remove', true) && await attempt(() => actions.archiveMachine(machine))) router.back(); }} />}
    </Page>
  );
}
