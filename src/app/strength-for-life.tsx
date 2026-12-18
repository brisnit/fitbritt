import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { CHARCOAL } from '../components/demo';
import { MovementIcon } from '../components/movementIcon';
import { Button, Page, Panel, Row, Section, Txt } from '../components/ui';
import { CLASSIC_TEMPLATES } from '../data/defaults';
import { countsToward, MOVEMENTS, movementDef } from '../domain/movement';
import type { Movement, WorkoutTemplate } from '../domain/types';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space } from '../theme';

/**
 * Strength for Life: choose the training approach. Switching always asks first, and saves the current
 * workouts as collections, so custom routines are never overwritten without confirmation.
 */
export default function StrengthForLife() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const approach = sel.prefs(s).approach;
  const preview = sel.strengthForLife(s);
  const plan = sel.movementPlan(s);
  const covered = new Set(preview.flatMap((t) => t.items.flatMap((i) => { const e = sel.exerciseById(s, i.exerciseId); return e ? countsToward(e) : []; })));
  const missing = MOVEMENTS.filter((m) => !covered.has(m.id));
  const active = !!sel.activeSession(s);

  const choose = async (next: 'strength-for-life' | 'classic') => {
    const title = next === 'strength-for-life' ? 'Switch to Strength for Life?' : 'Switch back to upper and lower body?';
    const body = `Your ${s.templates.length} current workouts will be saved in My collections, so you can start them or copy from them any time. Your history, machines and working weights stay exactly as they are.`;
    if (!(await confirm(title, body, 'Switch'))) return;
    if (await attempt(() => actions.switchApproach(next))) router.back();
  };

  return (
    <Page modal title="Strength for Life" subtitle="Train for the life you want to live. Bit by bit.">
      <View style={{ marginTop: space.l, backgroundColor: CHARCOAL, borderRadius: radius.l, padding: space.l, gap: space.m }}>
        <Txt style={{ color: '#F7F8F4' }}>Three full-body workouts built around seven everyday movements: getting up from a chair, picking things up, climbing stairs, pushing, pulling, turning and walking.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {MOVEMENTS.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.full, borderWidth: 1, borderColor: '#3B433A', paddingHorizontal: space.s, paddingVertical: 4 }}>
              <MovementIcon movement={m.id} size={18} color="#C5F467" /><Txt v="caption" style={{ color: '#D5DBD2' }}>{m.label}</Txt>
            </View>
          ))}
        </View>
        <Txt v="small" style={{ color: '#A4ADA2' }}>Each week covers every movement, without asking for all seven every visit. Machines, cables, kettlebells, dumbbells, bodyweight and supported options all count equally. About an hour at the gym, warm-up included.</Txt>
      </View>

      <Section title="Your workouts" gap={space.m}>
        <Txt v="small" color="muted">Built from your settings: Train within my range, your clinician’s list and your equipment.{plan.deferred.length ? ` Deferred movements are left out: ${plan.deferred.map((m) => movementDef(m).label.toLowerCase()).join(', ')}.` : ''}</Txt>
        {preview.map((t) => <Preview key={t.id} t={t} />)}
        {missing.length > 0 && <Txt v="small" color="muted">Not included right now: {missing.map((m) => m.label.toLowerCase()).join(', ')}. Your settings or choices rule them out, and that’s fine. Nothing is ever added to make up the numbers.</Txt>}
      </Section>

      <View style={{ marginTop: space.xl, gap: space.s }}>
        {approach === 'strength-for-life'
          ? <><Txt color="accentText">Strength for Life is your training approach.</Txt>
            <Button kind="secondary" title="Rebuild my three workouts from my settings" disabled={active} onPress={() => choose('strength-for-life')} />
            <Button kind="quiet" title="Use the upper and lower body plan instead" disabled={active} onPress={() => choose('classic')} /></>
          : <Button big title="Make Strength for Life my approach" disabled={active} onPress={() => choose('strength-for-life')} />}
        {active && <Txt v="small" color="muted">Finish or stop the workout in progress before switching.</Txt>}
        <Txt v="small" color="muted">Weights never go up on their own, and nothing unlocks automatically. You can edit any workout afterwards.</Txt>
      </View>
      {approach === 'classic' && <Section title="Your current plan" gap={0}>
        {[...s.templates].sort((a, b) => a.position - b.position).map((t, i, l) => <Row key={t.id} title={`${t.name}: ${t.focus}`} detail={`${t.items.length} exercises`} last={i === l.length - 1} />)}
        {s.templates.length === 0 && <Txt color="muted">No workouts. The upper and lower plan has {CLASSIC_TEMPLATES.length}.</Txt>}
      </Section>}
    </Page>
  );
}

function Preview({ t }: { t: WorkoutTemplate }) {
  const { s } = useApp();
  return (
    <Panel>
      <Txt v="title">{t.name}</Txt>
      <Txt color="accentText">{t.focus}</Txt>
      {t.items.map((i) => {
        const e = sel.exerciseById(s, i.exerciseId);
        if (!e) return null;
        const m: Movement | undefined = countsToward(e)[0];
        return (
          <View key={i.exerciseId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <View style={{ width: 32, height: 32, borderRadius: radius.full, backgroundColor: CHARCOAL, alignItems: 'center', justifyContent: 'center' }}>
              {m ? <MovementIcon movement={m} size={20} color="#C5F467" /> : <Txt v="caption" style={{ color: '#A4ADA2' }}>+</Txt>}
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="strong">{e.name}</Txt>
              <Txt v="small" color="muted">{m ? movementDef(m).label : 'Supporting exercise'} · {i.sets} × {i.reps}{e.measure === 'seconds' ? ' seconds' : e.measure === 'minutes' ? ' minutes' : ''}</Txt>
            </View>
          </View>
        );
      })}
    </Panel>
  );
}
