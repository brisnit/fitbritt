import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ClipboardList, Download, Plus, Dumbbell, HeartPulse, Map as MapIcon, Ruler, SlidersHorizontal, Sparkles, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { TabScreen } from '../../components/tabScreen';
import { Button, Empty, LinkText, Panel, Press, Row, Section, Segments, Txt } from '../../components/ui';
import { WeekBar } from '../../components/weekBar';
import { WeekSummary } from '../../components/weekSummary';
import { MovementBalance } from '../../components/movementBalance';
import { MovementIcon } from '../../components/movementIcon';
import { countsToward } from '../../domain/movement';
import { formatDate, relativeDay } from '../../domain/dates';
import { hasDemo } from '../../components/demo';
import { preload } from '../../services/downloads';
import { trimForShort } from '../../domain/session';
import { useApp, useNow } from '../../state/app';
import * as sel from '../../state/selectors';
import { radius, space, useTheme } from '../../theme';

const STATUS = { completed: 'Completed', partial: 'Partly done, and it counts', stopped: 'Stopped early. Good call.', active: 'In progress' };

export default function Workout() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const now = useNow();
  const t = sel.today(s, now);
  const week = t.week.target > 0 ? `${t.week.visits} of ${t.week.target}` : `${t.week.visits} ${t.week.visits === 1 ? 'workout' : 'workouts'}`;
  const gate = sel.gate(s);
  const suggested = sel.template(s, t.date);
  const rhythmOn = sel.rhythm(s).enabled;
  const [picked, setPicked] = useState<string | null>(null);
  const [modeChoice, setMode] = useState<'full' | 'short' | null>(null);
  const mode = modeChoice ?? (params.mode === 'short' || t.state.simplified || sel.simplerWeek(s, t.date) ? 'short' : 'full');
  const template = s.templates.find((x) => x.id === picked) ?? suggested;
  const active = sel.activeSession(s);
  const suitable = template ? sel.suitableItems(s, template.items) : [];
  const items = mode === 'short' ? trimForShort(suitable) : suitable;
  const history = s.sessions.filter((x) => x.status !== 'active').sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt)).slice(0, 5);
  const begin = () => attempt(async () => { const first = items[0]?.exerciseId; if (first && hasDemo(first)) preload(first); await actions.startWorkout(mode, template?.id); router.push('/session'); });

  return (
    <TabScreen title="Workout">
      {rhythmOn ? <View style={{ marginTop: space.s }}><WeekSummary /></View> : (
        <View style={{ marginTop: space.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }}>
            <Txt v="small" color="muted" style={{ flexShrink: 1 }}>{week} this week</Txt><LinkText title="Change goal" onPress={() => router.push('/schedule')} />
          </View>
          <WeekBar done={t.week.visits} total={t.week.target} label={`${week} this week`} />
        </View>
      )}
      {sel.prefs(s).approach === 'strength-for-life'
        ? <Txt v="small" color="accentText" style={{ marginTop: space.m }}>Strength for Life. Train for the life you want to live.</Txt>
        : !active && <Press onPress={() => router.push('/strength-for-life')} label="Strength for Life: three full-body workouts around seven everyday movements. See how it would look for you." style={{ marginTop: space.l, borderRadius: radius.l, backgroundColor: c.surface, borderWidth: 1, borderColor: c.accentText, padding: space.l, gap: space.xs }}>
          <Txt v="caption" color="accentText">NEW</Txt>
          <Txt v="title">Strength for Life</Txt>
          <Txt color="muted">Three full-body workouts built around seven everyday movements. See how it would look for you. Nothing changes unless you choose it.</Txt>
        </Press>}

      {active ? (
        <Panel style={{ marginTop: space.xl }}>
          <Txt v="title">{active.name}</Txt><Txt color="muted">In progress, and saved after every set.</Txt>
          <Button big title="Pick up where I left off" onPress={() => router.push('/session')} />
        </Panel>
      ) : gate.mode !== 'open' ? (
        <Panel style={{ marginTop: space.xl }}>
          <HeartPulse size={28} color={c.warmText} /><Txt v="title">{gate.title}</Txt><Txt color="muted">{gate.body}</Txt>
          <Button title="Log a workout" kind={gate.mode === 'hold' ? 'secondary' : 'primary'} onPress={() => router.push('/log-visit')} />
          <Button kind="secondary" title="Health and safety" onPress={() => router.push('/health')} />
        </Panel>
      ) : template ? (
        <View style={{ marginTop: space.l, gap: space.l }}>
          <View>
            <Txt color="muted">{sel.gymDay(s, t.date) ? 'Today' : 'Up next, whenever you’re ready.'}</Txt>
            <Txt v="hero">{template.focus}</Txt>
          </View>
          <Segments options={[{ id: 'full', label: 'Full, about 60 min' }, { id: 'short', label: 'Short, about 25 min' }]} value={mode} onChange={setMode} />
          <View>
            {items.map((item, i) => {
              const ex = sel.exerciseById(s, item.exerciseId);
              if (!ex) return null;
              const built = sel.sessionItem(s, item);
              const check = sel.check(s, ex);
              return (
                <Press key={item.exerciseId} onPress={() => router.push(`/exercise/${ex.id}`)} label={`${ex.name}, ${item.sets} sets of ${built.reps}. ${!built.needsLoad ? 'No weights needed' : built.load ? `${built.count === 2 ? '2 × ' : ''}${built.load} ${built.unit}` : 'No weight set yet'}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 68, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 28, alignItems: 'center' }}>{countsToward(ex)[0] ? <MovementIcon movement={countsToward(ex)[0]} size={24} color={c.accentText} /> : null}</View>
                  <View style={{ flex: 1, paddingVertical: space.s }}>
                    <Txt v="strong">{ex.name}</Txt>
                    <Txt v="small" color={check.level === 'caution' ? 'warmText' : 'muted'}>{check.level === 'caution' ? check.reasons[0] : `${mode === 'short' ? Math.min(built.sets, item.sets) : built.sets} sets of ${built.reps}`}</Txt>
                  </View>
                  {!built.needsLoad ? <Txt v="small" color="muted">No weights</Txt> : built.load ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>{built.count === 2 && <Txt v="small" color="muted">2 ×</Txt>}<Txt v="title">{built.load}</Txt><Txt v="small" color="muted">{built.unit}</Txt></View> : <Txt v="small" color="accentText">Set up</Txt>}
                </Press>
              );
            })}
          </View>
          <Button big title="Start workout" onPress={begin} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <LinkText title="Edit this workout" onPress={() => router.push(`/template/${template.id}`)} />
            <LinkText title="Log one I did" onPress={() => router.push('/log-visit')} />
          </View>
        </View>
      ) : <Empty title="No workouts yet" body="Log a workout to get going." />}

      {gate.mode === 'open' && !active && (
        <Section title="Or pick another">
          <View style={{ flexDirection: 'row', gap: space.s }}>
            {[...s.templates].sort((a, b) => a.position - b.position).map((x) => (
              <Press key={x.id} role="radio" feel="select" selected={x.id === template?.id} label={`${x.name}, ${x.focus}`} onPress={() => setPicked(x.id)} style={{ flex: 1, borderRadius: radius.m, backgroundColor: c.surface, borderWidth: 2, borderColor: x.id === template?.id ? c.accentText : c.surface, padding: space.m, minHeight: 84, justifyContent: 'space-between' }}>
                <Txt v="title">{x.name.replace('Workout ', '')}</Txt><Txt v="caption" color="muted">{x.focus}</Txt>
              </Press>
            ))}
          </View>
        </Section>
      )}

      {gate.mode === 'open' && <MovementBalance />}

      <Section title="Set up" gap={0}>
        <Row icon={SlidersHorizontal} title="My machines and weights" detail="Seats, weights and notes" value={String(s.machines.filter((m) => !m.archived).length)} onPress={() => router.push('/machines')} />
        <Row icon={CalendarDays} title="My Weekly Rhythm" detail={rhythmOn ? 'Your week, day by day' : 'Six days of movement. One intentional day of rest.'} onPress={() => router.push('/rhythm')} />
        <Row icon={Plus} title="Log an activity" detail="A walk, a ride, a swim or anything else" onPress={() => router.push('/log-activity')} />
        <Row icon={Sparkles} title="Strength for Life" detail={sel.prefs(s).approach === 'strength-for-life' ? 'Your approach. Rebuild or change it' : 'See three full-body workouts built for you'} onPress={() => router.push('/strength-for-life')} />
        <Row icon={Ruler} title="Train within my range" detail="What suits your knees, balance and body" onPress={() => router.push('/range')} />
        <Row icon={Download} title="Downloaded exercises" detail="Demonstrations for when you’re offline" onPress={() => router.push('/downloads')} last />
      </Section>

      <Section title="Explore" gap={0}>
        <Row icon={MapIcon} title="Exercise library" detail="Search, filter, favourites" value={String(sel.library(s).length)} onPress={() => router.push('/exercises')} />
        <Row icon={Dumbbell} title="Kettlebell workouts" detail="Collections you can do at home or the gym" onPress={() => router.push('/kettlebells')} />
        <Row icon={TrendingUp} title="Deadlifts and hip hinges" detail="Twelve variations, side by side" onPress={() => router.push('/movements?family=hinge')} />
        <Row icon={TrendingUp} title="Building toward squats" detail="Options to choose from, at your own pace" onPress={() => router.push('/movements?family=squat')} last />
      </Section>

      <Section title="Recent" action={history.length ? <LinkText title="See all" onPress={() => router.push('/history')} /> : undefined} gap={0}>
        {history.length ? history.map((x, i) => <Row key={x.id} icon={ClipboardList} title={x.name} detail={`${relativeDay(x.date, t.date)}. ${STATUS[x.status]}`} value={x.minutes ? `${x.minutes} min` : undefined} last={i === history.length - 1} onPress={() => router.push(`/history?id=${x.id}`)} />)
          : <Txt color="muted">Your visits will show up here. {sel.gymDay(s, t.date) || nextDay(s, t.date) ? `The first one could be ${sel.gymDay(s, t.date) ? 'today' : formatDate(nextDay(s, t.date) ?? t.date)}.` : ''}</Txt>}
      </Section>
    </TabScreen>
  );
}
const nextDay = (s: Parameters<typeof sel.gymDay>[0], date: string) => sel.coachFacts(s, new Date(`${date}T12:00:00`)).nextGymDate;
