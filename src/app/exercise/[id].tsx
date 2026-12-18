import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bookmark, BookmarkCheck, Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { Demo } from '../../components/demo';
import { Accordion, Block, Bullets, Demands, Label, loadText, measureWord, Muscles, STATUSES } from '../../components/exerciseBits';
import { Button, Chip, IconButton, LinkText, Page, Panel, Press, Row, Txt, Wrap } from '../../components/ui';
import { formatDate } from '../../domain/dates';
import { isFreeWeight, measureOf, tipsOf, usesWeight } from '../../domain/library';
import { setsDone } from '../../domain/session';
import { STOP } from '../../content/shared';
import { movementDef, movementInfo, requirements } from '../../domain/movement';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { radius, space, useTheme } from '../../theme';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const ex = sel.exerciseById(s, id);
  if (!ex) return <Page title="Exercise not found"><Txt color="muted">It may have been removed.</Txt></Page>;

  const h = sel.health(s);
  const info = movementInfo(ex);
  const needs = requirements(ex);
  const movementLine = info.role === 'foundation' && info.movement ? `Movement: ${movementDef(info.movement).label}${info.also.length ? `, also ${info.also.map((m) => movementDef(m).label.toLowerCase()).join(' and ')}` : ''}`
    : info.role === 'combined' ? `Movements: ${info.also.map((m) => movementDef(m).label).join(', ')}`
    : info.also.length ? `${info.role === 'supporting' ? 'Supporting exercise' : info.role === 'mobility' ? 'Mobility' : 'Conditioning'} for ${info.also.map((m) => movementDef(m).label.toLowerCase()).join(' and ')}` : '';
  const check = sel.check(s, ex);
  const note = sel.noteFor(s, ex.id);
  const blocked = h.blockedExercises.includes(ex.id);
  const weighted = usesWeight(ex);
  const machine = sel.machineFor(s, ex.id);
  const settings = machine ? sel.settingsFor(s, machine.id) : null;
  const plan = sel.loadPlanFor(s, machine?.id ?? null);
  const planned = sel.template(s)?.items.find((x) => x.exerciseId === ex.id);
  const sets = settings?.approvedSets ?? planned?.sets ?? 3;
  const reps = settings?.approvedReps ?? planned?.reps ?? (measureOf(ex) === 'seconds' ? 30 : measureOf(ex) === 'minutes' ? 10 : 10);
  const last = s.results.filter((r) => r.exerciseId === ex.id && !r.skipped).sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastSets = last ? s.sets.filter((x) => x.sessionId === last.sessionId && x.exerciseId === ex.id) : [];
  const lastCount = last?.machineId ? sel.settingsFor(s, last.machineId)?.count : null;

  const session = sel.activeSession(s);
  const state = sel.sessionState(session);
  const current = state?.phase === 'lift' ? state.items[state.index] : null;
  const here = current?.exerciseId === ex.id ? current : null;
  const gate = sel.gate(s);
  const setUp = () => router.push(`/machine?exerciseId=${ex.id}${machine ? `&id=${machine.id}` : ''}`);
  const toggleNote = (p: Parameters<typeof actions.updateNote>[1]) => attempt(() => actions.updateNote(ex.id, p));

  // The last set moves the workout on to "How did that feel?", which lives on the workout screen.
  const completeSet = () => attempt(async () => {
    const lastOne = !!here && here.done.length + 1 >= here.sets;
    await actions.dispatch({ type: 'complete-set', now: Date.now() });
    if (lastOne) router.back();
  });

  const startOne = () => attempt(async () => {
    await actions.startWorkout('full', undefined, { name: ex.name, items: [{ exerciseId: ex.id, sets, reps, restSec: 90 }] });
    router.push('/session');
  });

  return (
    <Page title={ex.name} right={
      <View style={{ flexDirection: 'row' }}>
        <IconButton icon={note.saved ? BookmarkCheck : Bookmark} label={note.saved ? 'Saved for later. Tap to remove' : 'Save for later'} color={note.saved ? 'accentText' : 'text'} onPress={() => toggleNote({ saved: !note.saved })} />
        <IconButton icon={Heart} label={note.favorite ? 'Favorite. Tap to remove' : 'Add to favorites'} color={note.favorite ? 'accentText' : 'text'} onPress={() => toggleNote({ favorite: !note.favorite })} />
      </View>
    }>
      <View style={{ marginTop: space.l }}><Demo exercise={ex} /></View>

      {check.level !== 'ok' && (
        <Panel style={{ marginTop: space.l }}>
          <Txt v="strong" color="warmText">{check.range ? 'Outside your current range' : check.level === 'blocked' ? 'Not in your plan' : 'Take care'}</Txt>
          {check.reasons.map((r) => <Txt key={r} v="small">{r}</Txt>)}
          {check.range && <LinkText title="Train within my range" onPress={() => router.push('/range')} />}
        </Panel>
      )}

      <Block label="What this helps you do">
        {info.movement || info.also.length ? (
          <Press role="link" onPress={() => router.push(`/movement/${info.movement ?? info.also[0]}`)} label={`${movementLine}. Opens the movement.`} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt v="strong" color="accentText">{movementLine}</Txt>
          </Press>
        ) : null}
        {info.helps.length > 0 && <><Txt v="small" color="muted">Helps you:</Txt><Bullets items={info.helps} /></>}
      </Block>

      <Block label="Works your"><Muscles ex={ex} /></Block>
      {!!ex.why && <Block label="Why this movement"><Txt>{ex.why}</Txt></Block>}
      <Block label="Quick form tips"><Bullets items={tipsOf(ex)} /></Block>

      <Block label="Today’s set">
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Tile label={weighted ? (isFreeWeight(ex) && settings?.count === 2 ? 'Each weight' : 'Weight') : 'Weight'} value={weighted ? (plan?.load ? `${plan.load}` : '—') : 'Body'} unit={weighted && plan?.load ? plan.unit : weighted ? '' : 'weight'} />
          <Tile label="Sets" value={String(here?.sets ?? sets)} />
          <Tile label={measureOf(ex) === 'reps' ? 'Reps' : measureOf(ex) === 'seconds' ? 'Seconds' : 'Minutes'} value={String(here?.reps ?? reps)} />
        </View>
        {weighted && plan?.load && settings?.count === 2 && <Txt v="small" color="muted">{loadText(plan.load, plan.unit, 2)}</Txt>}
        {weighted && <LinkText title={plan?.load ? `Change ${machine?.name ?? 'setup'}` : isFreeWeight(ex) || ex.kind === 'barbell' ? 'Add the weight you use' : 'Set up this machine'} onPress={setUp} />}
      </Block>

      <Block label="Last time">
        {last ? (
          <View>
            <Txt v="strong">{formatDate(last.date, 'medium')}</Txt>
            <Txt color="muted">
              {weighted ? `${loadText(last.load, last.unit, lastCount)}, ` : ''}{last.completedSets} of {last.plannedSets} sets{lastSets.length ? `, ${lastSets.map((x) => x.reps).join(' / ')} ${measureOf(ex) === 'reps' ? 'reps' : measureWord(measureOf(ex), 2).split(' ')[1]}` : ''}{last.feel ? `. Felt ${last.feel}` : ''}
            </Txt>
          </View>
        ) : <Txt color="muted">Not done yet. Your history will appear here.</Txt>}
      </Block>

      <View style={{ marginTop: space.xl, gap: space.s }}>
        {here ? <Button big title={`Complete set ${Math.min(here.done.length + 1, here.sets)} of ${here.sets}`} onPress={completeSet} disabled={here.needsLoad && here.load === null} />
          : session ? <Button big kind="secondary" title={`Back to your workout, ${setsDone(state!)} sets done`} onPress={() => router.push('/session')} />
          : gate.mode === 'open' && check.level !== 'blocked' ? <Button big title="Start this exercise" hint="Starts a short session with just this exercise, warm-up first" onPress={startOne} /> : null}
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Button style={{ flex: 1 }} kind="secondary" title="Make this work for me" onPress={() => router.push(`/modify?id=${ex.id}`)} />
          <Button style={{ flex: 1 }} kind="secondary" title="Swap exercise" onPress={() => router.push(`/modify?id=${ex.id}&focus=swap`)} />
        </View>
      </View>

      <Block label="Your status">
        <Wrap>{STATUSES.map((x) => <Chip key={x.id} label={x.label} selected={note.status === x.id} onPress={() => toggleNote({ status: note.status === x.id ? null : x.id })} />)}</Wrap>
        <Txt v="small" color="muted">Just a note for you. “Approved for me” is for movements a clinician or trainer has okayed; FitBritt can’t approve anything itself.</Txt>
      </Block>

      <Accordion title="More about this exercise">
        <Label>Set up</Label><Bullets items={ex.setup} />
        <Label>{ex.kind === 'machine' || ex.kind === 'cable' ? 'Seat' : 'Starting position'}</Label><Txt>{ex.seat}</Txt>
        {!!ex.grip && <><Label>Grip</Label><Txt>{ex.grip}</Txt></>}
        {!!ex.height && <><Label>Equipment height</Label><Txt>{ex.height}</Txt></>}
        <Label>Move</Label><Bullets items={ex.cues} />
        <Label>Breathe</Label><Txt>{ex.breathing}</Txt>
        <Label>Watch out for</Label><Bullets items={ex.mistakes} />
        {!!ex.differs && <><Label>How it compares</Label><Txt>{ex.differs}</Txt></>}
        {ex.family && <LinkText title={ex.family === 'hinge' ? 'All deadlift and hip-hinge variations' : 'Building toward squats'} onPress={() => router.push(`/movements?family=${ex.family}`)} />}
        <Label>What it asks of your body</Label><Demands ex={ex} />
        <Label>At a glance</Label>
        <Bullets items={[`Equipment: ${needs.equipment}`, `Knees: ${needs.range}`, needs.stability, needs.mobility, needs.accessibility.join('. '), `Technique: ${needs.technique}`]} />
        <Label>Stay safe</Label><Bullets items={[...ex.safety, ex.capacity]} /><Txt color="muted">{STOP}</Txt>
        <Txt v="small" color="muted">This is general education, not medical advice, and hasn’t been reviewed by a clinician for you.</Txt>
      </Accordion>

      <View style={{ marginTop: space.xl }}>
        <Row title="Your history" detail="Every session, by equipment" onPress={() => router.push(`/exercise-history?id=${ex.id}`)} />
        <Button kind="quiet" title={blocked ? 'My clinician says this one’s okay' : 'My clinician ruled this out'} onPress={() => attempt(() => actions.updateHealth({ blockedExercises: blocked ? h.blockedExercises.filter((x) => x !== ex.id) : [...h.blockedExercises, ex.id] }))} />
      </View>
    </Page>
  );
}


function Tile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.m, padding: space.m, gap: 2 }} accessible accessibilityLabel={`${label}: ${value} ${unit ?? ''}`}>
      <Txt v="caption" color="muted">{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, flexWrap: 'wrap' }}><Txt v="title">{value}</Txt>{!!unit && <Txt v="small" color="muted">{unit}</Txt>}</View>
    </View>
  );
}
