import { useRouter } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { addDays, formatTime } from '../domain/dates';
import type { DayItem } from '../domain/day';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { GUTTER, radius, space, type, useTheme } from '../theme';
import { Plate } from './plate';
import { Button, Txt } from './ui';

type TodayView = ReturnType<typeof sel.today>;

function mealHeadline(i: DayItem, when: 'now' | 'soon' | 'later'): string {
  if (when === 'now') return i.title === 'Breakfast' ? 'Breakfast time.' : `Time for ${i.title.toLowerCase()}.`;
  return when === 'soon' ? `${i.title} is coming up.` : `${i.title} is next, at ${formatTime(i.minutes)}.`;
}

/** Side by side when both fit on one line, otherwise one above the other. */
const PAIR = { flexGrow: 1, flexBasis: 'auto', paddingHorizontal: space.m } as const;

/** The one thing to do. It owns the accent color so it's readable from across the room. */
export function NextMoveCard({ today, now }: { today: TodayView; now: Date }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const { next, date } = today;
  const item = next.kind === 'item' ? next.item : null;
  const meal = item?.mealId ? sel.mealById(s)(item.mealId) : undefined;
  const skip = () => item && attempt(() => actions.skipItem(date, item.id));

  let headline = 'That’s today.'; let detail = ''; let buttons: React.ReactNode = null;
  if (next.kind === 'resume') {
    headline = 'Your workout is waiting.'; detail = 'Everything is saved right where you left it.';
    buttons = <Button kind="ink" title="Pick up where I left off" onPress={() => router.push('/session')} />;
  } else if (next.kind === 'done') {
    const first = sel.dayItems(s, addDays(date, 1), now).find((x) => x.kind === 'meal');
    detail = first ? `Nothing left to do. Tomorrow starts with ${first.detail?.toLowerCase() ?? 'breakfast'} at ${formatTime(first.minutes)}.` : 'Nothing left to do. Rest up.';
  } else if (item) {
    const when = next.when;
    switch (item.kind) {
      case 'meal':
        headline = mealHeadline(item, when);
        detail = meal ? (meal.minutes <= 1 ? 'Ready right away' : `${meal.minutes} minutes to prepare`) : 'Let’s find something that sounds good.';
        buttons = (
          <>
            {meal ? <Button kind="ink" title="View meal" onPress={() => router.push(`/meal/${meal.id}?date=${date}&slot=${item.slot}`)} />
              : <Button kind="ink" title="What should I eat?" onPress={() => router.push(`/what-to-eat?slot=${item.slot}`)} />}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {meal && <Button kind="onAccent" style={PAIR} title="Another option" onPress={() => attempt(() => actions.swapMeal(date, item.slot!))} />}
              <Button kind="onAccent" style={PAIR} title="Already ate" onPress={() => router.push(`/log-food?slot=${item.slot}`)} />
            </View>
          </>
        );
        break;
      case 'gym': {
        const open = sel.gate(s).mode === 'open';
        headline = when === 'later' ? `Gym at ${formatTime(item.minutes)}.` : 'Gym day. You’re ready.';
        detail = open ? `${item.detail}. About an hour, or a short version if you need it.` : 'Go at your own pace and log the visit.';
        buttons = (
          <>
            <Button kind="ink" title={open ? 'Open workout' : 'Log a workout'} onPress={() => router.push(open ? '/workout' : '/log-visit')} />
            <Button kind="onAccent" title="Not today" onPress={() => router.push('/move-workout')} />
          </>
        );
        break;
      }
      case 'sweet':
        headline = 'Something sweet?'; detail = item.detail ? `You planned ${item.detail.toLowerCase()}. Enjoy it.` : 'Dessert is part of the plan.';
        buttons = <><Button kind="ink" title={item.detail ? 'Had it' : 'See the options'} onPress={() => (item.mealId ? attempt(() => actions.logMeal({ slot: 'sweet', mealId: item.mealId, label: item.detail! })) : router.push('/sweet'))} /><Button kind="onAccent" title="Not tonight" onPress={skip} /></>;
        break;
      case 'morning':
        headline = 'Start with a quick check-in.'; detail = 'Ten seconds, then breakfast.';
        buttons = <><Button kind="ink" title="Check in" onPress={() => router.push('/check-in?kind=morning')} /><Button kind="onAccent" title="Skip it" onPress={skip} /></>;
        break;
      default:
        headline = when === 'later' ? 'You’re all set for now.' : 'How did today go?';
        detail = when === 'later' ? `Next is your evening check-in at ${formatTime(item.minutes)}.` : 'Take 20 seconds to look back.';
        buttons = <><Button kind="ink" title="Check in" onPress={() => router.push(`/check-in?kind=${item.id}`)} /><Button kind="onAccent" title="Skip it" onPress={skip} /></>;
    }
  }

  // Long words like "Mediterranean" get smaller type, because a name should never split in the middle of one.
  const plate = width < 360 ? 104 : 150;
  const room = width - GUTTER * 4 - space.m - (plate - space.xxl);
  const longest = Math.max(1, ...(meal?.name.split(/[\s-]+/).map((w) => w.length) ?? []));
  const size = Math.round(Math.max(26, Math.min(type.display.fontSize, room / (longest * 0.47))));

  return (
    <View style={{ backgroundColor: c.accent, borderRadius: radius.l, padding: GUTTER, gap: space.l, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Txt v="small" color="onAccent">Your next move</Txt>
          <Txt v="title" color="onAccent" accessibilityRole="header">{headline}</Txt>
          {meal && <Txt v="display" color="onAccent" style={{ marginTop: space.s, fontSize: size, lineHeight: size + 1 }}>{meal.name}</Txt>}
          {!!detail && <Txt color="onAccent">{detail}</Txt>}
        </View>
        {meal && <View style={{ marginRight: -space.xxl, marginTop: space.s }}><Plate portions={meal.portions} size={plate} /></View>}
      </View>
      {buttons && <View style={{ gap: space.s }}>{buttons}</View>}
    </View>
  );
}
