import { useRouter } from 'expo-router';
import { CalendarDays, Camera, Flag, History, NotebookPen, Plus, Ruler } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { TabScreen } from '../../components/tabScreen';
import { Button, Empty, LinkText, Row, Section, Segments, Txt } from '../../components/ui';
import { EverydayWins } from '../../components/everydayWins';
import { MonthlyReflection } from '../../components/monthlyReflection';
import { WeekSummary } from '../../components/weekSummary';
import { MovementBalance } from '../../components/movementBalance';
import { WeightChart } from '../../components/weightChart';
import { addDays, weekStart } from '../../domain/dates';
import { milestoneTitle } from '../../domain/milestones';
import { strengthByMachine } from '../../domain/progression';
import { recoveredDays } from '../../domain/review';
import { formatNumber, formatWeight, toDisplayWeight, weightUnit } from '../../domain/units';
import { dailyPoints, inRange, RANGES, type RangeId } from '../../domain/weight';
import { countsAsVisit } from '../../domain/workoutSchedule';
import { useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space, useTheme } from '../../theme';

const Stat = ({ label, value, unit }: { label: string; value: string; unit?: string }) => (
  <View style={{ width: '50%', paddingVertical: space.m, paddingRight: space.s }} accessible accessibilityLabel={`${label}: ${value} ${unit ?? ''}`}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}><Txt v="display">{value}</Txt>{unit && <Txt v="small" color="muted">{unit}</Txt>}</View><Txt v="small" color="muted">{label}</Txt>
  </View>
);
const Grid = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{children}</View>;

export default function Progress() {
  const { c } = useTheme();
  const { s, actions } = useApp();
  const router = useRouter();
  const [range, setRange] = useState<RangeId>('90d');
  const today = actions.todayKey();
  const { units, hideWeight, weeklyTarget } = sel.prefs(s);
  const w = sel.weight(s, today);
  const all = dailyPoints([...s.weights]);
  const shown = inRange(all, range, today);
  const unit = weightUnit(units);
  const change = (kg: number | null) => (kg === null ? 'Not yet' : Math.abs(toDisplayWeight(kg, units)) < 0.1 ? 'Steady' : `${kg < 0 ? '−' : '+'}${formatNumber(Math.abs(toDisplayWeight(kg, units)))}`);
  const goal = sel.nextGoal(s, today);
  const days = RANGES.find((r) => r.id === range)!.days;
  const from = days === null || !all.length ? all[0]?.date ?? today : addDays(today, 1 - days);

  const visits = s.sessions.filter(countsAsVisit);
  const hours = visits.reduce((n, x) => n + (x.minutes ?? 0), 0) / 60;
  const weeks = Array.from({ length: 8 }, (_, i) => { const start = addDays(weekStart(today), -7 * (7 - i)); return { start, n: new Set(visits.filter((v) => v.date >= start && v.date <= addDays(start, 6)).map((v) => v.date)).size }; });
  const strength = strengthByMachine([...s.workingWeights], [...s.results]).filter((x) => s.machines.some((m) => m.id === x.machineId));
  const active = sel.allActiveDates(s);

  return (
    <TabScreen title="Progress">
      {sel.rhythm(s).enabled && <View style={{ marginTop: space.m }}><WeekSummary /></View>}
      {!hideWeight && (
        <View style={{ marginTop: space.m }}>
          {w.current ? <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View accessible accessibilityLabel={`Current weight ${formatWeight(w.current.kg, units)}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Txt v="giant">{formatNumber(toDisplayWeight(w.current.kg, units))}</Txt><Txt v="title" color="muted">{unit}</Txt></View>
            </View>
            {w.changeKg !== null && <Txt color="muted">{Math.abs(toDisplayWeight(w.changeKg, units)) < 0.1 ? 'Right where you started. ' : `${formatWeight(Math.abs(w.changeKg), units)} ${w.changeKg < 0 ? 'down' : 'up'} from ${formatWeight(w.startingKg!, units)}. `}{goal ? `${formatWeight(goal.remainingKg, units)} to your next milestone.` : ''}</Txt>}
            <Button style={{ marginTop: space.l }} icon={Plus} title="Log weight" onPress={() => router.push('/log-weight')} />
            <View style={{ marginTop: space.xl, gap: space.l }}>
              <Segments options={RANGES} value={range} onChange={setRange} />
              {shown.length ? <WeightChart key={range} points={shown} all={all} units={units} from={from} to={today} /> : <Txt color="muted">No weigh-ins in this range.</Txt>}
            </View>
            <View style={{ marginTop: space.l }}><Grid>
              <Stat label="7-day average" value={w.average7 === null ? 'Not yet' : formatNumber(toDisplayWeight(w.average7, units))} unit={w.average7 === null ? undefined : unit} />
              <Stat label="Weekly trend" value={change(w.weekly)} unit={w.weekly === null ? undefined : unit} />
              <Stat label="Monthly trend" value={change(w.monthly)} unit={w.monthly === null ? undefined : unit} />
              {w.goalKg !== null && <Stat label="Long-term goal" value={formatNumber(toDisplayWeight(w.goalKg, units))} unit={unit} />}
            </Grid><Txt v="caption" color="muted">Trends compare 7-day averages, so one high or low day doesn’t mean much.</Txt></View>
            <LinkText title="See every weigh-in" onPress={() => router.push('/weights')} />
          </> : <Empty title="Start whenever you like" body="Log one weigh-in and your trend begins here. It’s completely optional." action={<Button icon={Plus} title="Log weight" onPress={() => router.push('/log-weight')} />} />}
        </View>
      )}

      <EverydayWins />
      <MovementBalance compact />
      <MonthlyReflection />
      <Section title="At the gym">
        <Grid>
          <Stat label="Gym visits" value={String(new Set(visits.map((v) => v.date)).size)} />
          <Stat label="Time moving" value={formatNumber(Math.round(hours * 10) / 10)} unit="hours" />
          <Stat label="Full workouts" value={String(visits.filter((v) => v.status === 'completed' && v.mode !== 'visit').length)} />
          <Stat label="Partial workouts" value={String(visits.filter((v) => v.status === 'partial' || v.status === 'stopped').length)} />
          <Stat label="Exercises done" value={String(s.results.filter((r) => !r.skipped).length)} />
        </Grid>
        <View accessible accessibilityLabel={`Visits per week over the last eight weeks: ${weeks.map((x) => x.n).join(', ')}`}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            {weeks.map((x, i) => <View key={x.start} style={{ flex: 1, gap: 4 }}>{Array.from({ length: Math.max(weeklyTarget, x.n, 1) }, (_, n, total = Math.max(weeklyTarget, x.n, 1)) => <View key={n} style={{ height: 18, borderRadius: 4, backgroundColor: total - n <= x.n ? c.accent : c.raised }} />)}<Txt v="caption" color={i === 7 ? 'text' : 'muted'} center numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ marginHorizontal: -12, maxWidth: 60 }}>{i === 7 ? 'Now' : i % 2 ? ' ' : `${Number(x.start.slice(5, 7))}/${Number(x.start.slice(8))}`}</Txt></View>)}
          </View>
        </View>
      </Section>

      {strength.length > 0 && <Section title="Your working weights" gap={0}>
        {strength.map((x) => { const m = s.machines.find((y) => y.id === x.machineId)!; return <Row key={x.machineId} title={m.name} detail={x.latest > x.first ? `Started at ${x.first} ${x.unit}` : `${x.sessions} ${x.sessions === 1 ? 'session' : 'sessions'}`} value={`${x.latest} ${x.unit}`} onPress={() => router.push(`/machine-history?id=${x.machineId}`)} />; })}
      </Section>}

      <Section title="Showing up">
        <Grid>
          <Stat label="Days checked in" value={String(active.length)} />
          <Stat label="Meals logged" value={String(s.mealLogs.filter((l) => l.kind !== 'skipped').length)} />
          <Stat label="Meals planned" value={String(s.plans.length)} />
          <Stat label="Times you came back" value={String(recoveredDays(s.days, active).length)} />
        </Grid>
      </Section>

      <Section gap={0}>
        <Row icon={CalendarDays} title="Calendar" onPress={() => router.push('/calendar')} />
        <Row icon={Flag} title="Milestones" value={nextUp(s, hideWeight, units)} onPress={() => router.push('/milestones')} />
        <Row icon={NotebookPen} title="Weekly review" onPress={() => router.push('/weekly-review')} />
        <Row icon={History} title="Gym history" onPress={() => router.push('/history')} />
        <Row icon={Ruler} title="Measurements" onPress={() => router.push('/measurements')} />
        <Row icon={Camera} title="Progress photos" detail="Private, and only on this phone" onPress={() => router.push('/photos')} last />
      </Section>
    </TabScreen>
  );
}
const nextUp = (s: ReturnType<typeof useApp>['s'], hide: boolean, units: 'imperial' | 'metric') => {
  const done = s.milestones.filter((m) => m.achievedOn && !(hide && m.kind.startsWith('weight'))).sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!))[0];
  return done ? milestoneTitle(done, units) : undefined;
};
