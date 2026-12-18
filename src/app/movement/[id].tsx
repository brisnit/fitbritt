import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CHARCOAL, Demo, demoLabel } from '../../components/demo';
import { MovementIcon } from '../../components/movementIcon';
import { Button, Choices, Field, Page, Row, Section, Segments, ToggleRow, Txt } from '../../components/ui';
import { formatDate } from '../../domain/dates';
import { KNEE_RANGES, RANGE_PREFS, demandsOf, levelOf } from '../../domain/library';
import { countsToward, isMovement, movementDef, movementInfo, relatedTo, STATUS } from '../../domain/movement';
import type { Confidence, Ease, Exercise, Movement } from '../../domain/types';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { radius, space } from '../../theme';

type Filter = 'all' | 'supported' | 'seated' | 'simpler';
const FILTERS: { id: Filter; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'supported', label: 'Supported' }, { id: 'seated', label: 'Seated' }, { id: 'simpler', label: 'Simpler' }];
const EASE: { id: Ease; label: string }[] = [{ id: 'easier', label: 'Easier' }, { id: 'same', label: 'About the same' }, { id: 'harder', label: 'Harder' }];
const CONFIDENCE: { id: Confidence; label: string }[] = [{ id: 'high', label: 'Confident' }, { id: 'some', label: 'Somewhat' }, { id: 'low', label: 'Not yet' }];
const effort = (e: Exercise) => { const d = demandsOf(e); return d.knee + d.hip + d.back + d.balance + d.technique + ['beginner', 'intermediate', 'advanced'].indexOf(levelOf(e)) * 2; };

/**
 * One movement: what it is, why it matters, how to practise it within your range, and what you've done.
 * Every action here is the user's choice. Nothing unlocks or gets heavier on its own.
 */
export default function MovementDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [checking, setChecking] = useState(false);
  const [ease, setEase] = useState<Ease | null>(null);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [note, setNote] = useState('');
  if (!isMovement(id)) return <Page title="Movement not found">{null}</Page>;
  const m: Movement = id;
  const def = movementDef(m);
  const today = actions.todayKey();
  const row = sel.movementBalance(s, 'week', today).find((r) => r.id === m)!;
  const plan = sel.movementPlan(s);
  const h = sel.health(s);
  const library = sel.library(s);
  const practises = library.filter((e) => countsToward(e).includes(m));
  const supporting = library.filter((e) => !countsToward(e).includes(m) && relatedTo(e).includes(m));
  const fits = (e: Exercise) => sel.check(s, e).level !== 'blocked';
  const suitable = sel.suitableFor(s, m);
  const shown = (filter === 'all' ? practises : filter === 'supported' ? suitable.filter((e) => e.supported) : filter === 'seated' ? suitable.filter((e) => e.seated) : [...suitable].sort((a, b) => effort(a) - effort(b)).slice(0, 5));
  const demo = [...suitable, ...practises].find((e) => demoLabel(e.id) === 'Video') ?? [...suitable, ...practises].find((e) => demoLabel(e.id));
  const history = s.results.filter((r) => !r.skipped && r.completedSets > 0 && (() => { const e = sel.exerciseById(s, r.exerciseId); return !!e && countsToward(e).includes(m); })())
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const wins = s.milestones.filter((w) => w.kind === 'personal' && w.movement === m && w.achievedOn).sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!));
  const checks = s.movementChecks.filter((c) => c.movement === m).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const setAside = practises.filter((e) => sel.check(s, e).range).length;
  const knee = KNEE_RANGES.find((k) => k.id === h.kneeRange);
  const prefs = RANGE_PREFS.filter((p) => h.rangePrefs.includes(p.id)).map((p) => p.label.toLowerCase());
  const exerciseRow = (e: Exercise, i: number, list: Exercise[]) => {
    const c = sel.check(s, e);
    const info = movementInfo(e);
    return <Row key={e.id} title={e.name} last={i === list.length - 1} onPress={() => router.push(`/exercise/${e.id}`)}
      detail={c.level === 'blocked' ? c.reasons[0] : [e.seated ? 'Seated' : e.supported ? 'Supported' : null, levelOf(e) === 'beginner' ? 'Beginner' : levelOf(e) === 'intermediate' ? 'Intermediate' : 'Advanced', demoLabel(e.id), info.role === 'combined' ? 'Several movements at once' : null].filter(Boolean).join(' · ')} />;
  };
  const save = () => attempt(async () => {
    await actions.recordMovementCheck({ date: today, movement: m, ease, confidence, comfort: null, note });
    setChecking(false); setEase(null); setConfidence(null); setNote('');
  });

  return (
    <Page title={def.label} subtitle="Strength for Life. Train for the life you want to live.">
      <View style={{ marginTop: space.l, flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: CHARCOAL, borderRadius: radius.l, padding: space.l }}>
        <MovementIcon movement={m} size={56} color="#C5F467" />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="caption" style={{ color: '#A4ADA2' }}>THIS WEEK</Txt>
          <Txt v="heading" style={{ color: '#F7F8F4' }}>{STATUS[row.status].label}</Txt>
          <Txt v="small" style={{ color: '#A4ADA2' }}>{STATUS[row.status].detail}</Txt>
        </View>
      </View>

      <Section title="What it is"><Txt>{def.what}</Txt></Section>
      <Section title="Why it matters in everyday life">
        <Txt>{def.why}</Txt>
        <View style={{ gap: space.xs }}>{def.examples.map((x) => <Txt key={x} color="muted">• {x}</Txt>)}</View>
      </Section>

      {demo && <Section title="See it">
        <Txt v="small" color="muted">{demo.name}</Txt>
        <Demo exercise={demo} compact />
      </Section>}

      <Section title="Your range and comfort">
        <Txt>{knee ? `Knee range: ${knee.label.toLowerCase()}.` : 'You haven’t set a knee range.'}{prefs.length ? ` Your preferences: ${prefs.join(', ')}.` : ''}</Txt>
        <Txt color="muted">{setAside ? `${setAside} of ${practises.length} options for this movement are set aside by your settings. Each one says why.` : `All ${practises.length} options fit your settings.`}</Txt>
        {row.status === 'restricted' && <Txt color="muted">Nothing suits your settings right now, and that’s completely fine. Restricted movements are never counted against you.</Txt>}
        <Row title="Train within my range" detail="Change what suits your knees, balance and body" onPress={() => router.push('/range')} last />
      </Section>

      <Section title="What you can do" gap={0}>
        <ToggleRow title="Defer this movement" detail="Leave it out of your workouts, and out of swaps, until you bring it back." value={plan.deferred.includes(m)} onChange={() => attempt(() => actions.toggleMovementPlan('deferred', m))} />
        <ToggleRow title="Save for later" detail="Keep it on your list to come back to." value={plan.later.includes(m)} onChange={() => attempt(() => actions.toggleMovementPlan('later', m))} />
        <ToggleRow title="Discuss with my physical therapist" detail="Adds it to your list of questions." value={plan.discuss.includes(m)} onChange={() => attempt(() => actions.toggleMovementPlan('discuss', m))} last />
      </Section>
      {plan.discuss.includes(m) && <Txt v="small" color="muted" style={{ marginTop: space.s }}>A question you could ask: “Which {def.label.toLowerCase()} exercises, and how much range, are right for me at the moment?”</Txt>}

      <Section title="Find a variation">
        <Segments options={FILTERS} value={filter} onChange={setFilter} />
        <Txt v="small" color="muted">{filter === 'all' ? 'Every option that practises this movement.' : filter === 'simpler' ? 'The least demanding options that fit your settings, simplest first.' : `${filter === 'supported' ? 'Supported' : 'Seated'} options that fit your settings.`}</Txt>
        <View>{shown.length ? shown.map(exerciseRow) : <Txt color="muted">Nothing like that fits your settings right now. That’s fine: you can defer this movement or ask your physical therapist.</Txt>}</View>
      </Section>

      {supporting.length > 0 && <Section title="Supporting exercises" gap={0}>
        <Txt v="small" color="muted" style={{ marginBottom: space.s }}>These strengthen muscles this movement relies on. They help, but aren’t counted as practising it.</Txt>
        {supporting.filter(fits).map(exerciseRow)}
      </Section>}

      <Section title="Your history" gap={0}>
        {history.length ? history.map((r, i) => <Row key={r.id} title={sel.exerciseById(s, r.exerciseId)?.name ?? r.exerciseId} detail={`${formatDate(r.date)}. ${r.completedSets} ${r.completedSets === 1 ? 'set' : 'sets'}`} last={i === history.length - 1} />)
          : <Txt color="muted">Nothing completed yet. It shows up here once you finish an exercise for it.</Txt>}
      </Section>

      <Section title="Your accomplishments">
        {wins.length ? wins.map((w) => <Txt key={w.id}><Txt v="small" color="muted">{formatDate(w.achievedOn!)} · </Txt>{w.title}</Txt>) : <Txt color="muted">No wins for this movement yet.</Txt>}
        <Button kind="secondary" title={`Log a win: “${def.winPrompt}”`} onPress={() => attempt(async () => { await actions.recordWin(def.winPrompt, today, m); })} />
        {checks.slice(0, 5).map((c) => <Txt key={c.id} v="small"><Txt v="small" color="muted">{formatDate(c.date)} · </Txt>{[c.ease && `Felt ${EASE.find((x) => x.id === c.ease)!.label.toLowerCase()}`, c.confidence && `${CONFIDENCE.find((x) => x.id === c.confidence)!.label.toLowerCase()}`, c.note].filter(Boolean).join('. ')}</Txt>)}
        {checking ? <View style={{ gap: space.m }}>
          <Txt>Compared with before, how does {def.label.toLowerCase()} feel in everyday life?</Txt>
          <Choices options={EASE} value={ease} onChange={setEase} />
          <Txt>How confident do you feel doing it?</Txt>
          <Choices options={CONFIDENCE} value={confidence} onChange={setConfidence} />
          <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={200} placeholder="Stairs at work felt steadier" />
          <Button title="Save how it feels" disabled={!ease && !confidence && !note.trim()} onPress={save} />
          <Button kind="quiet" title="Cancel" onPress={() => setChecking(false)} />
        </View> : <Button kind="quiet" title="How does it feel lately?" onPress={() => setChecking(true)} />}
      </Section>
      <Txt v="small" color="muted" style={{ marginTop: space.xl }}>Educational information, not medical advice. If a clinician has given you limits, follow theirs.</Txt>
    </Page>
  );
}
