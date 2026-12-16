import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, Page, Rise, Row, Txt, goBack } from '../components/ui';
import { formatDate, minutesOfDay, relativeDay } from '../domain/dates';
import { recommend, slotForTime } from '../domain/food';
import { FOCUS_LABEL, ROUGH_CHOICES, ROUGH_OPENING, roughReply, SUPPORT_NOTE, type RoughAction, type RoughChoice } from '../domain/roughDay';
import type { Meal } from '../domain/types';
import { moveOptions } from '../domain/workoutSchedule';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function RoughDay() {
  const params = useLocalSearchParams<{ choice?: RoughChoice }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const date = actions.todayKey();
  const [choice, setChoice] = useState<RoughChoice | null>(ROUGH_CHOICES.some((c) => c.id === params.choice) ? params.choice! : null);
  const [line, setLine] = useState(0);
  const [meals, setMeals] = useState<Meal[] | null>(null);
  const [moving, setMoving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const started = useRef(false);
  const day = sel.dayState(s, date);

  // Opening this is enough. Nobody should have to fill in a form to have a hard day.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void attempt(async () => {
      if (!day.rough) await actions.startRoughDay();
      if (params.choice === 'simpler') await actions.updateDay(date, { simplified: true });
    });
  }, [actions, attempt, date, day.rough, params.choice]);

  const gymDay = sel.gymDay(s, date) && !s.sessions.some((x) => x.date === date && x.status !== 'active');
  const opening = ROUGH_OPENING(sel.profile(s).firstName);
  const finish = (text: string) => { setNote(text); setMoving(false); setMeals(null); };
  const pick = (id: RoughChoice) => { setChoice(id); setNote(null); setMeals(null); setMoving(false); if (id === 'simpler') void attempt(() => actions.updateDay(date, { simplified: true })); };

  const act = (id: RoughAction) => attempt(async () => {
    const focus = FOCUS_LABEL[id];
    if (focus) { await actions.updateDay(date, { focus, simplified: true }); finish(`That’s your one thing: ${focus.toLowerCase()}. Everything else can wait.`); return; }
    switch (id) {
      case 'what-to-eat': router.replace('/what-to-eat'); break;
      case 'easy-meals': {
        const now = new Date();
        const slot = slotForTime(minutesOfDay(now), sel.prefs(s));
        setMeals(recommend({ feeling: 'surprise', minutes: 10, place: 'home', slot: slot === 'sweet' ? 'snack' : slot }, sel.allMeals(s), sel.foodRules(s), sel.taste(s, date)).map((x) => x.meal));
        break;
      }
      case 'move-workout': setMoving(true); break;
      case 'short-workout': router.replace('/workout?mode=short'); break;
      case 'rest-today': await actions.moveWorkout(date, null); finish('Rest it is. Nothing to make up later. Your next workout is the same as always.'); break;
      case 'reduce-notifications': await actions.updateDay(date, { notifications: 'reduced' }); finish('One reminder at most today. Back to normal tomorrow.'); break;
      case 'pause-notifications': await actions.updateDay(date, { notifications: 'paused' }); finish('Quiet for the rest of today. Back to normal tomorrow.'); break;
      case 'another-line': setLine(line + 1); break;
      default: goBack();
    }
  });
  const reply = choice && roughReply(choice, { gymDay, line });

  return (
    <Page modal title={reply ? reply.title : opening.title} subtitle={reply ? reply.body : opening.body} footer={
      choice ? <><Button kind="quiet" title="Something else" onPress={() => { setChoice(null); setNote(null); setMeals(null); setMoving(false); }} /><Button kind="secondary" title="Back to today" onPress={() => router.dismissTo('/')} /></>
        : <>
          {day.notifications !== 'paused' && <Button kind="quiet" title="Pause reminders for today" onPress={() => act('pause-notifications')} />}
          <Button kind="quiet" title="Actually, I’m okay now" onPress={() => attempt(async () => { await actions.endRoughDay(); router.dismissTo('/'); })} />
        </>
    }>
      <View style={{ marginTop: space.xl, gap: space.s }}>
        {!reply && ROUGH_CHOICES.map((x) => <Button key={x.id} kind="secondary" title={x.label} onPress={() => pick(x.id)} style={{ justifyContent: 'flex-start', minHeight: 64 }} />)}
        {note && <Rise><Txt v="title" accessibilityLiveRegion="polite">{note}</Txt></Rise>}
        {reply && !note && !meals && !moving && reply.actions.map((a, i) => <Button key={a.id} kind={i === 0 ? 'primary' : 'secondary'} title={a.label} onPress={() => act(a.id)} />)}
        {meals?.map((m, i) => <Rise key={m.id} delay={i * 60}><Row title={m.name} detail={`${m.minutes} min. ${m.portions.map((p) => p.label).slice(0, 2).join(', ')}`} onPress={() => router.replace(`/meal/${m.id}`)} /></Rise>)}
        {moving && moveOptions(date, sel.prefs(s).workoutDays, [...s.moves]).map((d) => <Button key={d} kind="secondary" title={relativeDay(d, date)} onPress={() => attempt(async () => { await actions.moveWorkout(date, d); finish(`Moved to ${formatDate(d)}. Today’s a rest day.`); })} />)}
      </View>
      <Txt v="small" color="muted" style={{ marginTop: space.xxl }}>{SUPPORT_NOTE}</Txt>
    </Page>
  );
}
