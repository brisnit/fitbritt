import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ReminderSetup } from '../components/reminderSetup';
import { Button, Choices, Page, Row, Section, TimeRow, ToggleRow, Txt } from '../components/ui';
import { formatTime, relativeDay } from '../domain/dates';
import { DAILY_LIMIT } from '../domain/notifications';
import type { Frequency } from '../domain/types';
import { permissionState, requestPermission, type PermissionState } from '../services/notifications';
import { desiredNotifications } from '../services/reminders';
import { WEB } from '../services/platform';
import { useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const LEVELS: { id: Frequency; label: string }[] = [{ id: 'gentle', label: `Gentle, up to ${DAILY_LIMIT.gentle}` }, { id: 'steady', label: `Steady, up to ${DAILY_LIMIT.steady}` }, { id: 'full', label: `Full, up to ${DAILY_LIMIT.full}` }];
const KINDS = [['morning', 'Morning motivation'], ['meal', 'Meals'], ['prep', 'Getting dinner ready'], ['gym', 'Gym days'], ['movement', 'A little movement'], ['evening', 'Evening check-in'], ['weight', 'Weekly weigh-in'], ['grocery', 'Groceries on Sunday'], ['bedtime', 'Winding down']] as const;

export default function Notifications() {
  const { s, store, actions, attempt, demo } = useApp();
  const router = useRouter();
  const now = useNow();
  const p = sel.notificationPrefs(s);
  const [permission, setPermission] = useState<PermissionState>('ask');
  useEffect(() => { permissionState().then((next) => setPermission((old) => (old === 'code' && next === 'ask' ? old : next)), () => undefined); }, [now]);
  const set = (x: Partial<typeof p>) => { void attempt(() => actions.updateNotificationPrefs(x)); };
  const date = actions.todayKey();
  const paused = sel.dayState(s, date).notifications === 'paused';
  const toggle = (on: boolean) => attempt(async () => {
    if (on) { const state = await requestPermission(); setPermission(state); if (state !== 'granted') return; }
    await actions.updateNotificationPrefs({ enabled: on });
  });
  const next = p.enabled ? desiredNotifications(store, now).slice(0, 4) : [];
  return (
    <Page title="Reminders" subtitle="Useful, never nagging. Anything you finish is cancelled.">
      <Section gap={0}><ToggleRow title="Reminders" value={p.enabled && permission === 'granted'} onChange={toggle} last /></Section>
      <ReminderSetup permission={permission} onChange={(next) => { setPermission(next); if (next === 'granted') void attempt(() => actions.updateNotificationPrefs({ enabled: true })); }} />
      {demo && <Txt color="warmText">Reminders don’t send in demo mode.</Txt>}
      {p.enabled && (!WEB || permission === 'granted') && <>
        <Section title="How many a day?"><Choices options={LEVELS} value={p.frequency} onChange={(frequency) => set({ frequency })} /><Button kind="secondary" title={paused ? 'Turn back on for today' : 'Pause for today'} onPress={() => attempt(() => actions.updateDay(date, { notifications: paused ? 'normal' : 'paused' }))} /></Section>
        <Section title="Coming up" gap={0}>{next.length ? next.map((n) => <Row key={n.id} title={n.body} detail={`${relativeDay(n.date, date)}, ${formatTime(n.minutes)}`} />) : <Txt color="muted">Nothing scheduled.</Txt>}</Section>
        <Section title="What to remind you about" gap={0}>{KINDS.map(([id, label], i) => <ToggleRow key={id} title={label} value={p.categories[id]} onChange={(v) => set({ categories: { ...p.categories, [id]: v } })} last={i === KINDS.length - 1} />)}</Section>
        <Section title="Quiet hours" gap={0}><TimeRow label="From" value={p.quietStart} onChange={(quietStart) => set({ quietStart })} /><TimeRow label="Until" value={p.quietEnd} onChange={(quietEnd) => set({ quietEnd })} /></Section>
        <Section title="Snooze for"><Choices options={[15, 30, 60].map((id) => ({ id, label: `${id} minutes` }))} value={p.snoozeMinutes} onChange={(snoozeMinutes) => set({ snoozeMinutes })} /></Section>
        <Section gap={0}><ToggleRow title="Keep it private" detail="Lock screen shows only “You have a reminder.”" value={p.discreet} onChange={(discreet) => set({ discreet })} last /></Section>
        <View style={{ height: space.l }} />
      </>}
      <Section gap={0}><Row title="Test reminders" detail="Send one in 10 seconds" onPress={() => router.push('/test-reminders')} last /></Section>
      {WEB && permission === 'granted' && <Txt v="small" color="muted">Finishing something offline can’t cancel its reminder until you’re back online. Open FitBritt at least once a week to keep them coming.</Txt>}
    </Page>
  );
}
