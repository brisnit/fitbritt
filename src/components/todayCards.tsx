import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { relativeDay, type DateKey } from '../domain/dates';
import { formatNumber, formatWeight, toDisplayWeight, weightUnit } from '../domain/units';
import type { WeekProgress } from '../domain/workoutSchedule';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { GUTTER, radius, space, useTheme } from '../theme';
import { Button, Press, Txt } from './ui';
import { WeekBar } from './weekBar';

/** Narrowest a card can be, at normal text size, before its button would wrap. */
const MIN_CARD = 152;

function Card({ stacked, title, label, onPress, action, onAction, children }: { stacked: boolean; title: string; label: string; onPress: () => void; action: string; onAction: () => void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surface, borderRadius: radius.l, padding: space.m, gap: space.m, justifyContent: 'space-between' }, !stacked && { flex: 1, minWidth: 0 }]}>
      <Press onPress={onPress} label={label} style={{ gap: space.xs, paddingHorizontal: space.xs, paddingTop: space.xs }}>
        <Txt v="caption" color="muted" style={{ letterSpacing: 0.5 }}>{title}</Txt>
        {children}
      </Press>
      <Button icon={Plus} title={action} onPress={onAction} style={{ paddingHorizontal: space.xs, gap: 6 }} />
    </View>
  );
}

/** Weight and gym, side by side. They stack when the screen is narrow or the text is large. */
export function TodayCards({ week, date, weightOnly }: { week: WeekProgress; date: DateKey; weightOnly?: boolean }) {
  const { s } = useApp();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const { units, hideWeight } = sel.prefs(s);
  const { current } = sel.weight(s, date);
  const stacked = (width - GUTTER * 2 - space.m) / 2 < MIN_CARD * fontScale;
  const count = week.target > 0 ? `${week.visits} of ${week.target}` : String(week.visits);
  return (
    <View style={{ flexDirection: stacked ? 'column' : 'row', gap: space.m, marginTop: space.m }}>
      {!hideWeight && (
        <Card stacked={stacked} title="CURRENT WEIGHT" action="Log weight" onAction={() => router.push('/log-weight')} onPress={() => router.push(current ? '/progress' : '/log-weight')}
          label={current ? `Current weight ${formatWeight(current.kg, units)}, ${relativeDay(current.date, date)}. Open progress` : 'No weight logged yet. Log weight'}>
          {current
            ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}><Txt v="display">{formatNumber(toDisplayWeight(current.kg, units))}</Txt><Txt v="heading" color="muted">{weightUnit(units)}</Txt></View>
            : <Txt v="display">None yet</Txt>}
          <Txt v="caption" color="muted">{current ? relativeDay(current.date, date) : 'Takes a few seconds'}</Txt>
        </Card>
      )}
      {!weightOnly && <Card stacked={stacked} title="THIS WEEK" action="Log workout" onAction={() => router.push('/log-visit')} onPress={() => router.push('/calendar')} label={`This week, ${count} workouts completed. Open calendar`}>
        <Txt v="display">{count}</Txt>
        <Txt v="caption" color="muted">Workouts completed</Txt>
        <View style={{ marginTop: space.s }}><WeekBar done={week.visits} total={week.target} label={`${count} workouts`} /></View>
      </Card>}
    </View>
  );
}
