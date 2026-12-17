import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { storageStatus, type StorageStatus } from '../services/database';
import { exportBackup } from '../services/files';
import { applyUpdate, installHelp, onUpdateReady, recall, remember, WEB } from '../services/platform';
import { useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';
import { Button, Panel, Txt } from './ui';

const DAY = 86_400_000;

/** At most one quiet note at the top of Today, for things only the web app needs. Nothing on the phone apps. */
export const Notices = () => (WEB ? <WebNotices /> : null);

function WebNotices() {
  const { s, attempt, demo } = useApp();
  const router = useRouter();
  const now = useNow().getTime();
  const [update, setUpdate] = useState(false);
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [, redraw] = useState(0);
  useEffect(() => onUpdateReady(() => setUpdate(true)), []);
  useEffect(() => { storageStatus().then(setStatus, () => undefined); }, [s]);
  const hide = (id: string, days: number) => { remember(`later.${id}`, String(now + days * DAY)); redraw((n) => n + 1); };
  const hidden = (id: string) => Number(recall(`later.${id}`)) > now;

  if (update && !hidden('update')) {
    return <Note title="A new version is ready" body="It takes a second, and your data stays put." main="Update now" onMain={applyUpdate} onLater={() => hide('update', 1)} />;
  }
  if (demo) return null;
  if (installHelp() && !hidden('install')) {
    return <Note title="Add FitBritt to your Home Screen" body="Right now you’re in a browser tab, which can lose your data if it isn’t opened for a while." main="Show me how" onMain={() => router.push('/install')} onLater={() => hide('install', 1)} />;
  }
  const started = Date.parse(sel.profile(s).onboardedAt ?? '');
  const last = status?.lastBackup ? Date.parse(status.lastBackup) : started;
  if (status && now - last > (status.lastBackup ? 14 : 3) * DAY && !hidden('backup')) {
    return <Note title="Time for a quick backup" body="Your data is only on this phone. One file in iCloud Drive keeps it safe." main="Back up now" onMain={() => { void attempt(async () => { if (await exportBackup(s, true)) setStatus(await storageStatus()); }); }} onLater={() => hide('backup', 1)} />;
  }
  return null;
}

const Note = ({ title, body, main, onMain, onLater }: { title: string; body: string; main: string; onMain: () => void; onLater: () => void }) => (
  <Panel style={{ marginBottom: space.l }}>
    <View style={{ gap: space.xs }}><Txt v="strong">{title}</Txt><Txt v="small" color="muted">{body}</Txt></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}><Button style={{ flexGrow: 1 }} title={main} onPress={onMain} /><Button kind="secondary" title="Later" onPress={onLater} /></View>
  </Panel>
);
