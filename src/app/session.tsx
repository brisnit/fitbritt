import { Redirect, useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, HeartPulse, Info, Minus, Plus, Undo2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Demo, hasDemo } from '../components/demo';
import { loadText, measureWord } from '../components/exerciseBits';
import { Button, Chip, Field, IconButton, LinkText, Press, Row, Stepper, Txt } from '../components/ui';
import { WARMUPS } from '../content/exercises';
import { formatDuration, relativeDay } from '../domain/dates';
import { nextLoad } from '../domain/progression';
import { isFreeWeight, tipsOf } from '../domain/library';
import { PAIN_STEPS, saunaAvailable, activeHold } from '../domain/safety';
import { preload } from '../services/downloads';
import { restRemaining, setsDone, type SessionItem, type SessionState } from '../domain/session';
import type { Feel } from '../domain/types';
import { useStayAwake } from '../services/awake';
import { haptic } from '../services/haptics';
import { confirm, useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';
import { GUTTER, radius, space, useTheme } from '../theme';

type Panel = 'none' | 'weight' | 'swap' | 'rest' | 'list';

export default function Session() {
  const { s } = useApp();
  const session = sel.activeSession(s);
  const state = sel.sessionState(session);
  if (!session || !state) return <Redirect href="/workout" />;
  return <Live name={session.name} date={session.date} state={state} />;
}

function Live({ name, date, state }: { name: string; date: string; state: SessionState }) {
  useStayAwake();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { actions, attempt } = useApp();
  const now = useNow(1000).getTime();
  const [panel, setPanel] = useState<Panel>('none');
  const rest = restRemaining(state, now);
  const total = state.items.reduce((n, i) => n + i.sets, 0);

  const buzzed = useRef<number | null>(null);
  useEffect(() => {
    if (state.restEndsAt !== null && rest === 0 && buzzed.current !== state.restEndsAt) { buzzed.current = state.restEndsAt; haptic('success'); }
  }, [rest, state.restEndsAt]);

  const leave = async () => {
    if (setsDone(state) === 0 && (await confirm('Leave this workout?', 'Nothing’s recorded yet. You can start again any time.', 'Leave', true))) { await attempt(() => actions.discardWorkout()); router.dismissTo('/workout'); return; }
    if (setsDone(state) > 0) router.dismissTo('/workout');
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, space.m) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: GUTTER - 12 }}>
        <IconButton icon={X} label="Leave workout. Your progress is saved" onPress={leave} />
        <View style={{ alignItems: 'center' }}><Txt v="small" color="muted" numberOfLines={1}>{name.replace(/^Workout \w: /, '')}</Txt><Txt v="strong" accessibilityLabel="Session time">{formatDuration((now - state.startedAt) / 1000)}</Txt></View>
        <Press onPress={() => router.push('/stop-workout')} label="I don’t feel right. Stop now" style={{ minHeight: 48, paddingHorizontal: space.m, flexDirection: 'row', gap: 6, alignItems: 'center' }}><HeartPulse size={20} color={c.warmText} /><Txt v="small" color="warmText">Stop</Txt></Press>
      </View>
      <View accessible accessibilityLabel={`${setsDone(state)} of ${total} sets done`} style={{ flexDirection: 'row', gap: 3, paddingHorizontal: GUTTER, marginTop: space.s }}>
        {state.items.map((it, i) => Array.from({ length: it.sets }, (_, n) => (
          <View key={`${i}.${n}`} style={{ flex: 1, height: 6, borderRadius: 2, marginRight: n === it.sets - 1 ? 4 : 0, backgroundColor: n < it.done.length ? c.accent : i === state.index && state.phase === 'lift' ? c.muted : c.raised }} />
        )))}
      </View>
      {state.phase === 'warmup' && <Warmup state={state} now={now} />}
      {state.phase === 'lift' && <Lift key={state.index} state={state} item={state.items[state.index]} date={date} rest={rest} panel={panel} setPanel={setPanel} />}
      {state.phase === 'feedback' && <Feedback state={state} />}
      {state.phase === 'cooldown' && <Cooldown state={state} />}
    </View>
  );
}

const Body = ({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) => (
  <>
    <ScrollView contentContainerStyle={{ padding: GUTTER, flexGrow: 1, gap: space.l }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    <View style={{ paddingHorizontal: GUTTER, paddingTop: space.s, gap: space.s }}>{footer}</View>
  </>
);

function Warmup({ state, now }: { state: SessionState; now: number }) {
  const { actions, attempt } = useApp();
  const left = state.warmupEndsAt ? Math.max(0, (state.warmupEndsAt - now) / 1000) : state.warmupMinutes * 60;
  return (
    <Body footer={state.warmupEndsAt
      ? <Button big title={left > 0 ? 'I’m warm. Let’s go' : 'Start lifting'} onPress={() => attempt(() => actions.dispatch({ type: 'finish-warmup' }))} />
      : <><Button big title="Start warmup" onPress={() => attempt(() => actions.dispatch({ type: 'start-warmup', now: Date.now() }))} /><Button kind="quiet" title="I’ve already warmed up" onPress={() => attempt(() => actions.dispatch({ type: 'finish-warmup' }))} /></>}>
      <Txt v="display" accessibilityRole="header">Warm up first</Txt>
      <Txt v="giant" accessibilityLabel={`${Math.ceil(left / 60)} minutes left`}>{formatDuration(left)}</Txt>
      <Txt color="muted">Easy pace. You should be able to hold a conversation the whole time.</Txt>
      <View>{WARMUPS.map((w, i) => <Row key={w.id} title={w.name} detail={w.note} last={i === WARMUPS.length - 1} />)}</View>
    </Body>
  );
}

function Lift({ state, item, date, rest, panel, setPanel }: { state: SessionState; item: SessionItem; date: string; rest: number; panel: Panel; setPanel: (p: Panel) => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const { s, actions, attempt } = useApp();
  const ex = sel.exerciseById(s, item.exerciseId)!;
  const machine = s.machines.find((m) => m.id === item.machineId);
  const settings = item.machineId ? sel.settingsFor(s, item.machineId) : null;
  const plan = sel.loadPlanFor(s, item.machineId);
  const previous = s.results.filter((r) => r.machineId && r.machineId === item.machineId && !r.skipped && r.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
  const previousReps = previous && s.sets.filter((x) => x.sessionId === previous.sessionId && x.exerciseId === previous.exerciseId).at(-1)?.reps;
  const go = (e: Parameters<typeof actions.dispatch>[0]) => attempt(() => actions.dispatch(e));
  const toggle = (p: Panel) => setPanel(panel === p ? 'none' : p);
  const review = item.done.length === 0 ? plan?.review : null;
  const note = sel.noteFor(s, ex.id);
  const showDemo = note.demo ? note.demo === 'open' : hasDemo(ex.id);
  const unitWord = (n: number) => measureWord(item.measure, n);
  const nextId = state.items.find((it, i) => i !== state.index && it.status === 'pending')?.exerciseId;
  useEffect(() => { if (nextId && hasDemo(nextId)) preload(nextId); }, [nextId]);

  const changeLoad = async (to: number) => {
    const over = item.confirmedLoad === null || to > item.confirmedLoad;
    if (over && !(await confirm(`Go up to ${to} ${item.unit}?`, 'Only if it feels right and fits your plan. You can come back down any time.', `Use ${to} ${item.unit}`))) return;
    await go({ type: 'set-load', load: to, confirmed: over });
  };

  if (item.needsLoad && item.load === null) {
    const setup = (help: boolean) => router.push(`/machine?exerciseId=${ex.id}${machine ? `&id=${machine.id}` : ''}&session=1${help ? '&help=1' : ''}`);
    return (
      <Body footer={<><Button big title={machine ? 'Add my weight' : isFreeWeight(ex) ? 'Set my weight' : 'Set up this machine'} onPress={() => setup(false)} /><Button kind="secondary" title="I need help establishing a starting weight" onPress={() => setup(true)} />
        <View style={{ flexDirection: 'row', gap: space.s }}><Button kind="quiet" style={{ flex: 1 }} title="Change exercise" onPress={() => toggle('swap')} /><Button kind="quiet" style={{ flex: 1 }} title="Skip" onPress={() => go({ type: 'skip' })} /></View></>}>
        <Txt v="display" accessibilityRole="header">{ex.name}</Txt>
        {panel === 'swap' ? <Swap state={state} item={item} close={() => setPanel('none')} /> : <>
          <Txt>{settings?.needsHelp ? 'This one’s waiting on a starting weight from a trainer or clinician. Ask at the front desk, or skip it today.' : 'You haven’t confirmed a weight for this machine yet. FitBritt won’t guess one for you.'}</Txt>
          <Txt color="muted">{ex.machine}</Txt>
          <Demo exercise={ex} compact />
          <View>{ex.setup.map((x, i) => <Row key={i} title={x} last={i === ex.setup.length - 1} />)}</View>
          <LinkText title="How to do it" onPress={() => router.push(`/exercise/${ex.id}`)} />
        </>}
      </Body>
    );
  }

  const up = settings && item.load !== null ? nextLoad(settings, item.load, 1) : null;
  const down = settings && item.load !== null ? nextLoad(settings, item.load, -1) : null;
  return (
    <Body footer={<>
      {rest > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.surface, borderRadius: radius.m, paddingHorizontal: space.s, minHeight: 64 }}>
          <IconButton icon={Minus} label="15 seconds less rest" onPress={() => go({ type: 'adjust-rest', seconds: -15, now: Date.now() })} />
          <Press onPress={() => toggle('rest')} label={`Rest, ${rest} seconds left. Change rest length`} style={{ alignItems: 'center' }}><Txt v="title" accessibilityLiveRegion="none">{formatDuration(rest)}</Txt><Txt v="caption" color="muted">Rest</Txt></Press>
          <IconButton icon={Plus} label="15 seconds more rest" onPress={() => go({ type: 'adjust-rest', seconds: 15, now: Date.now() })} />
        </View>
      )}
      <Button big title="Complete set" onPress={() => go({ type: 'complete-set', now: Date.now() })} />
      <View style={{ flexDirection: 'row', gap: space.s }}>
        <Button kind={panel === 'weight' ? 'secondary' : 'quiet'} style={{ flex: 1, paddingHorizontal: 4 }} title="Adjust" onPress={() => toggle('weight')} />
        <Button kind={panel === 'swap' ? 'secondary' : 'quiet'} style={{ flex: 1, paddingHorizontal: 4 }} title="Change" hint="Change exercise" onPress={() => toggle('swap')} />
        <Button kind="quiet" style={{ flex: 1, paddingHorizontal: 4 }} title={item.done.length ? 'Finish here' : 'Skip'} onPress={() => go({ type: item.done.length ? 'finish-early' : 'skip' })} />
      </View>
    </>}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: space.s }}>
          <Txt v="display" accessibilityRole="header">{ex.name}</Txt>
          <Txt color="muted">Set {Math.min(item.done.length + 1, item.sets)} of {item.sets}{machine && machine.name.toLowerCase() !== ex.name.toLowerCase() ? `, on ${machine.name}` : ''}</Txt>
        </View>
        <IconButton icon={Info} label="How to do it" onPress={() => router.push(`/exercise/${ex.id}`)} />
      </View>

      {panel === 'swap' ? <Swap state={state} item={item} close={() => setPanel('none')} /> : panel === 'weight' ? (
        <Animated.View entering={FadeIn.duration(180)} style={{ gap: space.s }}>
          <Txt v="heading">Adjust weight</Txt>
          {!item.needsLoad ? null : up !== null || down !== null
            ? <Stepper big label="weight" value={`${item.load}`} onMinus={() => { if (down !== null) void changeLoad(down); }} onPlus={() => { if (up !== null) void changeLoad(up); }} />
            : <TypedLoad item={item} onUse={changeLoad} />}
          <Stepper label={item.measure === 'seconds' ? 'Seconds' : item.measure === 'minutes' ? 'Minutes' : 'Reps'} value={String(item.reps)} onMinus={() => go({ type: 'set-reps', reps: item.reps - 1 })} onPlus={() => go({ type: 'set-reps', reps: item.reps + 1 })} />
          <Button kind="secondary" title="Looks good" onPress={() => setPanel('none')} />
        </Animated.View>
      ) : panel === 'rest' ? (
        <View style={{ gap: space.m }}><Txt v="heading">Rest between sets</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {[45, 60, 90, 120, 180].map((x) => <Chip key={x} label={formatDuration(x)} selected={item.restSec === x} onPress={() => { void go({ type: 'set-rest-length', seconds: x }); setPanel('none'); }} />)}
        </View><LinkText title="End rest now" onPress={() => { void go({ type: 'end-rest' }); setPanel('none'); }} /></View>
      ) : (
        <Animated.View key={item.done.length} entering={FadeInDown.duration(260)} style={{ gap: space.l }}>
          <View style={{ gap: space.s }}>
            <Press onPress={() => attempt(() => actions.updateNote(ex.id, { demo: showDemo ? 'closed' : 'open' }))} label={showDemo ? 'Hide the demonstration' : 'Show the demonstration'} selected={showDemo} feel="select"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
              <Txt v="small" color="muted">{showDemo ? 'Hide demonstration' : 'Show demonstration'}</Txt>
              {showDemo ? <ChevronUp size={20} color={c.muted} /> : <ChevronDown size={20} color={c.muted} />}
            </Press>
            {showDemo && <Demo exercise={ex} compact />}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xl }} accessible
            accessibilityLabel={`${item.needsLoad ? `${item.count === 2 ? 'two at ' : ''}${item.load} ${item.unit === 'lb' ? 'pounds' : 'kilograms'}${item.count === 2 ? ' each' : ''}, ` : ''}${unitWord(item.reps)}`}>
            {item.needsLoad && <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>{item.count === 2 && <Txt v="title" color="muted">2 ×</Txt>}<Txt v="giant">{item.load}</Txt><Txt v="title" color="muted">{item.unit}</Txt></View>}
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}><Txt v={item.needsLoad ? 'hero' : 'giant'}>{item.reps}</Txt><Txt v="title" color="muted">{unitWord(item.reps).split(' ')[1]}</Txt></View>
          </View>
          {item.count === 2 && <Txt v="small" color="muted">{loadText(item.load, item.unit, 2)}. Each weight is logged on its own.</Txt>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxl, rowGap: space.m }}>
            {!!settings?.seat && <View><Txt v="small" color="muted">Seat</Txt><Txt v="heading">{settings.seat}</Txt></View>}
            {!!settings?.pin && <View><Txt v="small" color="muted">Pin</Txt><Txt v="heading">{settings.pin}</Txt></View>}
            {previous && <View><Txt v="small" color="muted">{relativeDay(previous.date, date)}</Txt><Txt v="heading">{previous.load} {previous.unit}{previousReps ? ` × ${previousReps}` : `, ${previous.completedSets} sets`}</Txt></View>}
          </View>
          {!!machine?.notes && <Txt color="muted">{machine.notes}</Txt>}
          {review && review.kind !== 'none' && (
            <View style={{ backgroundColor: c.surface, borderRadius: radius.m, padding: space.l, gap: space.s }}>
              <Txt v="strong" color={review.kind === 'increase' ? 'accentText' : 'warmText'}>{review.kind === 'increase' ? `Ready to try ${review.to} ${item.unit}?` : review.kind === 'pain' ? 'Let’s be careful here' : 'Take it easy here'}</Txt>
              <Txt v="small" color="muted">{review.reason}</Txt>
              {review.kind === 'pain' ? <Button kind="secondary" title="Swap this exercise" onPress={() => setPanel('swap')} />
                : review.to !== null && review.to !== item.load && <Button kind="secondary" title={`Use ${review.to} ${item.unit}`} onPress={() => changeLoad(review.to!)} />}
            </View>
          )}
          {item.done.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt color="muted" style={{ flex: 1 }}>Done: {item.done.map((d) => (d.load === null ? unitWord(d.reps) : `${d.load} × ${d.reps}`)).join(', ')}</Txt>
            <IconButton icon={Undo2} label="Undo last set" onPress={() => go({ type: 'undo-set' })} />
          </View>}
          <View style={{ gap: 4 }}>{tipsOf(ex).slice(0, item.done.length === 0 ? 3 : 2).map((x, i) => <Txt key={i} v="small" color="muted">• {x}</Txt>)}</View>
        </Animated.View>
      )}
      <UpNext state={state} />
    </Body>
  );
}

function TypedLoad({ item, onUse }: { item: SessionItem; onUse: (v: number) => void }) {
  const [text, setText] = useState(String(item.load ?? ''));
  const value = Number(text.replace(',', '.'));
  return <View style={{ gap: space.s }}><Field label="Weight on the stack" suffix={item.unit} value={text} onChangeText={setText} keyboardType="decimal-pad" hint="Add this machine’s weight steps in My machines to get plus and minus buttons." /><Button kind="secondary" title="Use this weight" disabled={!(value > 0)} onPress={() => onUse(value)} /></View>;
}

function UpNext({ state }: { state: SessionState }) {
  const { s, actions, attempt } = useApp();
  const rest = state.items.map((it, i) => ({ it, i })).filter((x) => x.i !== state.index && x.it.status !== 'done');
  if (!rest.length) return null;
  return (
    <View style={{ marginTop: 'auto', paddingTop: space.l }}>
      <Txt v="small" color="muted">Machine busy? Tap another to do it first.</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingTop: space.s }}>
        {rest.map(({ it, i }) => <Chip key={i} label={sel.exerciseById(s, it.exerciseId)?.name ?? ''} onPress={() => attempt(() => actions.dispatch({ type: 'go-to', index: i }))} />)}
      </ScrollView>
    </View>
  );
}

function Swap({ state, item, close }: { state: SessionState; item: SessionItem; close: () => void }) {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const ex = sel.exerciseById(s, item.exerciseId)!;
  const options = sel.swapsFor(s, ex, state.items.map((i) => i.exerciseId)).slice(0, 5);
  const sameType = s.machines.filter((m) => m.exerciseId === ex.id && m.id !== item.machineId && !m.archived);
  const left = Math.max(1, item.sets - item.done.length);
  return (
    <Animated.View entering={FadeIn.duration(180)}>
      <Txt v="heading">Swap it for</Txt>
      {sameType.map((m) => { const p = sel.loadPlanFor(s, m.id); return <Row key={m.id} title={m.name} detail={[m.gym, 'Same exercise, different machine'].filter(Boolean).join('. ')} value={p?.load ? `${p.load} ${p.unit}` : 'No weight yet'} onPress={() => attempt(async () => { await actions.dispatch({ type: 'use-machine', machineId: m.id, load: p?.load ?? null, unit: p?.unit ?? 'lb' }); close(); })} />; })}
      {options.map((o) => {
        const built = sel.sessionItem(s, { exerciseId: o.id, sets: left, reps: item.reps, restSec: item.restSec });
        return <Row key={o.id} title={o.name} detail={`Works your ${o.primary.join(' and ')}`} value={!built.needsLoad ? 'No weights' : built.load ? loadText(built.load, built.unit, built.count) : 'No weight yet'} onPress={() => attempt(async () => { await actions.dispatch({ type: 'swap', item: { ...built, sets: left } }); close(); })} />;
      })}
      {!options.length && !sameType.length && <Txt color="muted">No suitable swap right now. Skipping is completely fine.</Txt>}
      <LinkText title="More ways to make this work" onPress={() => router.push(`/modify?id=${ex.id}`)} />
      <LinkText title="Never mind" onPress={close} />
    </Animated.View>
  );
}

const FEELS: { id: Feel; label: string; note: string }[] = [
  { id: 'easy', label: 'Easy', note: 'Plenty left' }, { id: 'comfortable', label: 'Comfortable', note: 'Worked, but in control' },
  { id: 'difficult', label: 'Difficult', note: 'Struggled near the end' }, { id: 'painful', label: 'Painful', note: 'Something hurt' },
];
function Feedback({ state }: { state: SessionState }) {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [pain, setPain] = useState(false);
  const save = (feel: Feel) => attempt(() => actions.dispatch({ type: 'feedback', feel }));
  if (pain) {
    return (
      <Body footer={<><Button kind="warm" title="Stop my workout" onPress={() => router.push('/stop-workout?symptom=pain')} /><Button kind="secondary" title="It was minor. Move on without it" onPress={() => save('painful')} /></>}>
        <Txt v="display" accessibilityRole="header">Let’s stop that one.</Txt>
        <Txt>Pain is a reason to stop, never something to push through.</Txt>
        <View>{PAIN_STEPS.map((x, i) => <Row key={i} title={x} last={i === PAIN_STEPS.length - 1} />)}</View>
      </Body>
    );
  }
  return (
    <Body footer={<LinkText title="Undo last set" onPress={() => attempt(() => actions.dispatch({ type: 'undo-set' }))} />}>
      <View style={{ gap: space.s }}><Txt color="muted">{sel.exerciseById(s, state.items[state.index].exerciseId)?.name}, done.</Txt><Txt v="display" accessibilityRole="header">How did that feel?</Txt></View>
      {FEELS.map((f) => <Button key={f.id} big kind="secondary" title={`${f.label}`} hint={f.note} onPress={() => (f.id === 'painful' ? setPain(true) : save(f.id))} />)}
    </Body>
  );
}

function Cooldown({ state }: { state: SessionState }) {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const h = sel.health(s);
  const sauna = saunaAvailable(h, activeHold([...s.holds]));
  const [took, setTook] = useState(false);
  const skipped = state.items.map((it, i) => ({ it, i })).filter((x) => x.it.status === 'skipped');
  return (
    <Body footer={<Button big title="Finish workout" onPress={() => attempt(async () => { await actions.finishWorkout(took ? h.saunaMinutes : null); router.dismissTo('/'); })} />}>
      <Txt v="display" accessibilityRole="header">{setsDone(state) ? 'That’s the work done.' : 'You showed up.'}</Txt>
      <Txt v="giant" accessibilityLabel={`${setsDone(state)} sets`}>{setsDone(state)}<Txt v="title" color="muted"> sets</Txt></Txt>
      <Txt color="muted">Cool down with five slow minutes of walking or easy pedaling. Breathe, sip some water if you’re thirsty, and stand up slowly.</Txt>
      {skipped.length > 0 && <View><Txt v="strong">Want to come back to any of these?</Txt>{skipped.map(({ it, i }) => <Row key={i} title={sel.exerciseById(s, it.exerciseId)?.name ?? ''} detail="Totally optional" onPress={() => attempt(() => actions.dispatch({ type: 'go-to', index: i }))} />)}</View>}
      {sauna && <View style={{ gap: space.s }}><Txt v="strong">Sauna, up to {h.saunaMinutes} minutes</Txt><Txt v="small" color="muted">Just for relaxing. Leave right away if you feel lightheaded, unwell or too hot.</Txt><View style={{ flexDirection: 'row' }}><Chip multi label="I used the sauna" selected={took} onPress={() => setTook(!took)} /></View></View>}
    </Body>
  );
}
