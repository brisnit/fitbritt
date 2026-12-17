import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { connectReminders, type PermissionState } from '../services/notifications';
import { WEB } from '../services/platform';
import { useApp } from '../state/app';
import { Button, Field, Panel, Txt } from './ui';

/** Explains why reminders can't be sent yet, and what to do about it. */
export function ReminderSetup({ permission, onChange }: { permission: PermissionState; onChange: (p: PermissionState) => void }) {
  const { attempt } = useApp();
  const router = useRouter();
  const [code, setCode] = useState('');
  if (permission === 'denied') {
    return WEB ? <Panel><Txt>Notifications are turned off for FitBritt. On iPhone, open Settings, then Notifications, then FitBritt, and allow them.</Txt></Panel>
      : <Panel><Txt>Notifications are turned off for FitBritt in your phone’s settings.</Txt><Button kind="secondary" title="Open settings" onPress={() => Linking.openSettings()} /></Panel>;
  }
  if (permission === 'install') return <Panel><Txt>iPhones only allow reminders from the Home Screen app.</Txt><Button kind="secondary" title="Add to your Home Screen" onPress={() => router.push('/install')} /></Panel>;
  if (permission === 'off') return <Panel><Txt v="strong">Reminders aren’t switched on yet</Txt><Txt color="muted">The web app needs a small service to send them, and it hasn’t been turned on for this site. Everything else works.</Txt></Panel>;
  if (permission === 'unsupported') return <Txt color="muted">This browser can’t receive reminders.</Txt>;
  if (permission === 'code') {
    return (
      <Panel>
        <Txt v="strong">Enter your setup code</Txt>
        <Txt color="muted">You only do this once. It keeps anyone else from using your reminder service.</Txt>
        <Field label="Setup code" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} autoComplete="off" />
        <Txt v="small" color="muted">To send a reminder on time, its time and this phone’s delivery address go to FitBritt’s own server. What it says, and everything you log, stays here.</Txt>
        <Button title="Turn on reminders" disabled={!code.trim()} onPress={() => attempt(async () => onChange(await connectReminders(code)))} />
      </Panel>
    );
  }
  return null;
}
