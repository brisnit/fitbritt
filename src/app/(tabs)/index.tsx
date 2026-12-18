import { useRouter } from 'expo-router';
import { CalendarDays, Check, Circle, CloudRain } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Celebration } from '../../components/celebration';
import { Notices } from '../../components/notices';
import { NextMoveCard } from '../../components/nextMove';
import { TabScreen } from '../../components/tabScreen';
import { RestToday } from '../../components/restToday';
import { TodayCards } from '../../components/todayCards';
import { TodayMovement } from '../../components/todayMovement';
import { WeekSummary } from '../../components/weekSummary';
import { Button, LinkText, Panel, Press, Rise, Row, Section, Txt } from '../../components/ui';
import { addDays, formatDate, formatTime, weekStart, weekday } from '../../domain/dates';
import { greeting, type DayItem } from '../../domain/day';
import { useApp, useNow } from '../../state/app';
import * as sel from '../../state/selectors';
import { space, useTheme } from '../../theme';

export default function Today() {
  const { s, actions, attempt } = useApp();
  const now = useNow();
  const router = useRouter();
  const t = sel.today(s, now);
  const insight = sel.topInsight(s, now);
  const reviewWeek = weekday(t.date) === 0 ? weekStart(t.date) : weekday(t.date) <= 2 ? addDays(weekStart(t.date), -7) : null;
  const hasHistory = reviewWeek !== null && sel.allActiveDates(s).some((d) => d >= reviewWeek && d <= addDays(reviewWeek, 6));
  const reviewDue = hasHistory && !s.reviews.some((r) => r.weekStart === reviewWeek);
  const restPeriod = sel.restNow(s, now);
  const [showAll, setShowAll] = useState(false);
  const rhythmOn = sel.rhythm(s).enabled;

  if (restPeriod && sel.restSettings(s).calmToday && !showAll) {
    return <TabScreen><RestToday period={restPeriod} onShowAll={() => setShowAll(true)} /></TabScreen>;
  }

  return (
    <>
      <TabScreen pinned={t.state.rough
        ? <Button kind="secondary" icon={CloudRain} title="Rough Day is on. You’re still in this." onPress={() => router.push('/rough-day')} />
        : <Button kind="secondary" icon={CloudRain} title="I’m having a rough day" onPress={() => router.push('/rough-day')} />}>
        <View style={{ marginTop: space.s, marginBottom: space.xl }}>
          <Txt v="display" accessibilityRole="header">{greeting(t.minutes)}, {sel.profile(s).firstName || 'friend'}.</Txt>
          <Txt v="display" color="accentText">Bit by bit.</Txt>
          <Txt color="muted" style={{ marginTop: space.s }}>{formatDate(t.date)}</Txt>
        </View>

        <Notices />
        {t.state.focus && (
          <Panel style={{ marginBottom: space.m }}>
            <Txt color="muted">Just one thing today</Txt>
            <Txt v="title">{t.state.focus}</Txt>
            <Button kind="secondary" title="Did it" icon={Check} onPress={() => attempt(() => actions.updateDay(t.date, { focus: null }))} />
          </Panel>
        )}
        <Rise><NextMoveCard today={t} now={now} /></Rise>
        <TodayMovement date={t.date} />

        {rhythmOn ? <View style={{ marginTop: space.m }}><WeekSummary /></View> : <TodayCards week={t.week} date={t.date} />}
        {rhythmOn && !sel.prefs(s).hideWeight && <TodayCards week={t.week} date={t.date} weightOnly />}
        {!rhythmOn && <View style={{ marginTop: space.l }}><Row icon={CalendarDays} title="My Weekly Rhythm" detail="Six days of movement. One intentional day of rest." onPress={() => router.push('/rhythm')} last /></View>}

        {reviewDue && <View style={{ marginTop: space.l }}><Row title="Your week in review" detail="A quick look back, and one idea" onPress={() => router.push(`/weekly-review?week=${reviewWeek}`)} last /></View>}

        <Section title="Today’s plan" action={<LinkText title="Edit times" onPress={() => router.push('/schedule')} />} gap={0}>
          {t.items.map((item, i) => <PlanRow key={item.id} item={item} last={i === t.items.length - 1} date={t.date} />)}
        </Section>

        <Press onPress={() => router.push('/coach')} label={`Coach: ${insight.text}`} style={{ marginTop: space.xl }}>
          <Txt v="small" color="muted">From your coach</Txt>
          <Txt v="title" style={{ marginTop: space.xs }}>{insight.text}</Txt>
        </Press>
      </TabScreen>
      <Celebration />
    </>
  );
}

function PlanRow({ item, last, date }: { item: DayItem; last: boolean; date: string }) {
  const { c } = useTheme();
  const router = useRouter();
  const { s, actions, attempt } = useApp();
  const done = item.status === 'done';
  const open = () => {
    if (item.kind === 'gym') router.push('/workout');
    else if (item.kind === 'meal') { if (item.mealId) router.push(`/meal/${item.mealId}?date=${date}&slot=${item.slot}`); else router.push(done ? '/food' : `/what-to-eat?slot=${item.slot}`); }
    else if (item.kind === 'sweet') router.push('/sweet');
    else router.push(`/check-in?kind=${item.id}`);
  };
  const toggle = () => attempt(async () => {
    if (item.slot) {
      const log = s.mealLogs.find((l) => l.date === date && l.slot === item.slot);
      if (log) await actions.deleteMealLog(log.id);
      else await actions.logMeal({ date, slot: item.slot, mealId: item.mealId, label: item.detail ?? item.title, kind: item.mealId ? 'planned' : 'other' });
    } else if (!done) open();
  });
  const word = { done: 'Done', skipped: 'Skipped', now: 'Now', later: '', open: '' }[item.status];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line, opacity: item.status === 'skipped' ? 0.55 : 1 }}>
      <Press onPress={open} label={`${formatTime(item.minutes)}, ${item.title}. ${item.detail ?? ''} ${word}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 66, paddingVertical: space.s }}>
        <Txt v="small" color={item.status === 'now' ? 'accentText' : 'muted'} style={{ width: 74 }} maxFontSizeMultiplier={1.4}>{formatTime(item.minutes)}</Txt>
        <View style={{ flex: 1 }}>
          <Txt v="strong" color={done ? 'muted' : 'text'}>{item.title}</Txt>
          {!!item.detail && <Txt v="small" color="muted">{item.detail}</Txt>}
        </View>
      </Press>
      {item.status === 'skipped'
        ? <Txt v="small" color="muted" style={{ paddingHorizontal: space.s }}>Skipped</Txt>
        : (
          <Press onPress={toggle} role="checkbox" selected={done} label={`Mark ${item.title} done`} feel="medium" style={{ width: 48, height: 56, alignItems: 'flex-end', justifyContent: 'center' }}>
            {done ? <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}><Check size={18} color={c.onAccent} strokeWidth={3} /></View> : <Circle size={26} color={item.status === 'now' ? c.accentText : c.muted} strokeWidth={1.6} />}
          </Press>
        )}
    </View>
  );
}
