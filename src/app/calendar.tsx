import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, IconButton, Page, Press, Row, Section, Txt } from '../components/ui';
import { formatDate, monthGrid, MONTHS, shiftMonth } from '../domain/dates';
import { milestoneTitle } from '../domain/milestones';
import { recoveredDays } from '../domain/review';
import { formatWeight } from '../domain/units';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';

export default function Calendar() {
  const { c } = useTheme();
  const { s, actions } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState(today);
  const { hideWeight, units } = sel.prefs(s);
  const [y, m] = month.split('-').map(Number);
  const shift = (by: number) => setMonth(shiftMonth(month, by));
  const active = sel.allActiveDates(s);
  const back = new Set(recoveredDays(s.days, active).map((d) => active.find((a) => a > d)!));
  const info = (date: string) => {
    const gym = s.sessions.filter((x) => x.date === date && x.status !== 'active');
    return {
      gym, full: gym.some((x) => x.status === 'completed'), meals: s.mealLogs.filter((l) => l.date === date && l.kind !== 'skipped'), weight: hideWeight ? undefined : s.weights.find((w) => w.date === date),
      milestones: s.milestones.filter((x) => x.achievedOn === date && !(hideWeight && x.kind.startsWith('weight'))), back: back.has(date), checked: s.checkIns.some((x) => x.date === date),
    };
  };
  const d = info(picked);
  const lines = [
    ...(d.meals.length ? [`${d.meals.length} ${d.meals.length === 1 ? 'meal' : 'meals'} checked in`] : []),
    ...(d.weight ? [`Weighed in at ${formatWeight(d.weight.kg, units)}`] : []), ...d.milestones.map((x) => `Milestone: ${milestoneTitle(x, units)}`), ...(d.back ? ['Came back after a hard day'] : []), ...(d.checked ? ['Checked in'] : []),
  ];
  const dot = (color: string, key: string) => <View key={key} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />;
  return (
    <Page title={MONTHS[m - 1]} subtitle={String(y)} right={<View style={{ flexDirection: 'row' }}><IconButton icon={ChevronLeft} label="Previous month" onPress={() => shift(-1)} /><IconButton icon={ChevronRight} label="Next month" onPress={() => shift(1)} /></View>}>
      <View style={{ flexDirection: 'row', marginTop: space.l }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <Txt key={i} v="caption" color="muted" center style={{ flex: 1 }}>{x}</Txt>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.s }}>
        {monthGrid(month).map((date) => {
          const x = info(date);
          const inside = date.startsWith(month);
          const on = date === picked;
          const gym = x.gym.length > 0;
          return (
            <Press key={date} feel="select" selected={on} disabled={!inside} onPress={() => setPicked(date)} label={`${formatDate(date)}${gym ? ', gym visit' : ''}${x.meals.length ? ', meals checked in' : ''}${x.weight ? ', weighed in' : ''}`} style={{ width: `${100 / 7}%`, height: 60, alignItems: 'center', opacity: inside ? 1 : 0 }}>
              <View style={{ width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: x.full ? c.accent : 'transparent', borderWidth: gym && !x.full ? 2 : on ? 2 : 0, borderColor: gym && !x.full ? c.accentText : c.text }}>
                <Txt v="strong" maxFontSizeMultiplier={1.2} color={x.full ? 'onAccent' : date > today ? 'muted' : 'text'}>{Number(date.slice(8))}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 3, height: 6, marginTop: 4 }}>{x.meals.length > 0 && dot(c.muted, 'm')}{x.weight && dot(c.text, 'w')}{(x.milestones.length > 0 || x.back) && dot(c.warm, 's')}</View>
            </Press>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m, marginTop: space.s }}>
        {([['Workout', <View key="a" style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.accent }} />], ['Partial', <View key="b" style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 2, borderColor: c.accentText }} />], ['Meals', dot(c.muted, 'c')], ...(hideWeight ? [] : [['Weigh-in', dot(c.text, 'd')]]), ['Milestone or comeback', dot(c.warm, 'e')]] as [string, React.ReactNode][]).map(([label, mark]) => <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{mark}<Txt v="caption" color="muted">{label}</Txt></View>)}
      </View>
      <Section title={formatDate(picked)} gap={space.s}>
        {d.gym.map((x) => <Row key={x.id} title={x.name} detail={x.status === 'partial' ? 'Partly done. Tap to edit' : 'Tap to edit'} value={x.minutes ? `${x.minutes} min` : undefined} onPress={() => router.push(`/log-visit?id=${x.id}`)} />)}
        {lines.length || d.gym.length ? lines.map((x, i) => <Txt key={i}>{x}</Txt>) : <Txt color="muted">{picked > today ? (sel.gymDay(s, picked) ? 'Gym day' : 'Rest day') : 'A quiet day. Those are part of it too.'}</Txt>}
        {picked <= today && <Button kind="secondary" icon={Plus} title="Log workout" style={{ marginTop: space.s }} onPress={() => router.push(`/log-visit?date=${picked}`)} />}
      </Section>
    </Page>
  );
}
