import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, Page } from '../components/ui';
import { BUTTONS } from '../domain/notifications';
import { actOnReminder, reminderByKey } from '../services/notifications';
import type { WebReminder } from '../services/reminders';
import { useApp } from '../state/app';
import { space } from '../theme';

/** Where a tapped reminder lands in the web app. iPhones don't show a web reminder's buttons, so they're here. */
export default function Reminder() {
  const { key, do: button } = useLocalSearchParams<{ key?: string; do?: string }>();
  const { store, actions, attempt } = useApp();
  const router = useRouter();
  const [r, setR] = useState<WebReminder | null | undefined>(undefined);
  const acted = useRef('');
  const act = (id: string, what: WebReminder) => attempt(async () => router.replace((await actOnReminder(id, what, store, actions)) as Href));
  useEffect(() => {
    let gone = false;
    reminderByKey(key ?? '').then((found) => {
      if (gone) return;
      if (found && button && BUTTONS[found.buttons].some((b) => b.id === button)) {
        if (acted.current !== `${key}${button}`) { acted.current = `${key}${button}`; void act(button, found); }
      } else setR(found);
    }, () => { if (!gone) setR(null); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per reminder
  }, [key, button]);
  if (r === null) return <Redirect href="/" />;
  if (!r) return null;
  return (
    <Page modal title={r.body}>
      <View style={{ marginTop: space.xl, gap: space.s }}>
        {BUTTONS[r.buttons].map((b, i) => <Button key={b.id} kind={i ? 'secondary' : 'primary'} title={b.label} onPress={() => act(b.id, r)} />)}
      </View>
    </Page>
  );
}
