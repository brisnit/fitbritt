import { useEffect, useState } from 'react';
import { ReminderSetup } from '../components/reminderSetup';
import { Button, Choices, Page, Panel, Row, Section, ToggleRow, Txt } from '../components/ui';
import { formatTime, minutesOfDay, relativeDay } from '../domain/dates';
import { TEST_DELAY_S, TEST_ID, type TestKind } from '../domain/notifications';
import { haptic } from '../services/haptics';
import { pendingReminders, permissionState, requestPermission, sendTest, type PermissionState } from '../services/notifications';
import { WEB } from '../services/platform';
import { useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';

const KINDS: { id: TestKind; label: string }[] = [{ id: 'meal', label: 'Meal' }, { id: 'gym', label: 'Workout' }, { id: 'checkin', label: 'Check-in' }];
const RESULT: Record<string, string> = {
  tap: 'You opened the reminder.', done: 'Done works.', skip: 'Skip works, and it was saved.', another: 'Show me another option works.', start: 'The main button works.', open: 'Open today’s plan works.',
};
const PERMISSION: Record<PermissionState, string> = { granted: 'On', denied: 'Off', ask: 'Not asked yet', unsupported: 'Not in this browser', install: 'Home Screen app only', off: 'Not switched on', code: 'Needs a code' };

export default function TestReminders() {
  const { s, store, actions, attempt, demo } = useApp();
  const now = useNow(1000);
  const tick = Math.floor(now.getTime() / 5000);
  const [kind, setKind] = useState<TestKind>('meal');
  const [quiet, setQuiet] = useState(false);
  const [dueAt, setDueAt] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [permission, setPermission] = useState<PermissionState>('ask');
  const [pending, setPending] = useState<Awaited<ReturnType<typeof pendingReminders>>>([]);
  useEffect(() => {
    permissionState().then((next) => setPermission((old) => (old === 'code' && next === 'ask' ? old : next)), () => undefined);
    pendingReminders().then(setPending, () => undefined);
  }, [tick]);

  const p = sel.notificationPrefs(s);
  const today = actions.todayKey();
  const last = s.notifications.find((n) => n.id === TEST_ID);
  const left = dueAt ? Math.ceil((dueAt - now.getTime()) / 1000) : 0;

  const send = () => attempt(async () => {
    setHeld(false);
    const state = permission === 'granted' ? permission : await requestPermission();
    setPermission(state);
    if (state !== 'granted') return;
    const sent = await sendTest(store, kind, quiet);
    setHeld(!sent);
    setDueAt(sent ? Date.now() + TEST_DELAY_S * 1000 : null);
    if (sent) haptic('success');
  });

  return (
    <Page title="Test reminders" subtitle="Send one, then lock your phone or swipe FitBritt closed." footer={<Button big title={left > 0 ? `Arriving in ${left}` : `Send in ${TEST_DELAY_S} seconds`} disabled={left > 0 || !['granted', 'ask', 'denied'].includes(permission)} onPress={send} />}>
      <ReminderSetup permission={permission} onChange={setPermission} />
      {held && <Panel><Txt v="strong">Held back, as it should be.</Txt><Txt color="muted">It’s quiet hours until {formatTime(p.quietEnd)}.</Txt></Panel>}
      {last && <Panel>
        <Txt v="strong">{last.status === 'snoozed' ? 'Snoozed. It comes back in 1 minute.' : last.itemId === 'later' ? 'Snooze was held back by quiet hours.' : RESULT[last.itemId ?? 'tap'] ?? RESULT.tap}</Txt>
        <Txt color="muted">{relativeDay(last.date, today)}, {formatTime(minutesOfDay(new Date(last.fireAt)))}</Txt>
      </Panel>}
      <Section title="Which one?">
        <Choices options={KINDS} value={kind} onChange={setKind} />
        <Txt v="small" color="muted">{WEB ? 'Tap the reminder to see its buttons.' : 'Press and hold the reminder to see its buttons.'} Remind me later brings a test back in 1 minute.</Txt>
        <ToggleRow title="Follow quiet hours" detail={`${formatTime(p.quietStart)} to ${formatTime(p.quietEnd)}. A test inside them shouldn’t arrive.`} value={quiet} onChange={setQuiet} last />
      </Section>
      <Section title="On this phone" gap={0}>
        <Row title="Permission" value={PERMISSION[permission]} />
        <Row title="Daily reminders" value={demo ? 'Off in demo mode' : p.enabled ? 'On' : 'Off'} />
        <Row title="Waiting to send" value={String(pending.length)} last={!pending.length} />
        {pending[0] && <Row title="Next one" value={`${relativeDay(pending[0].date, today)}, ${formatTime(pending[0].minutes)}`} last />}
      </Section>
    </Page>
  );
}
