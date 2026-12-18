import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Page, Panel, ToggleRow, Txt } from '../components/ui';
import { PREVIEW } from '../services/cloud/config';
import { removeBackup, setUpBackup, unlockBackup } from '../services/cloud/sync';
import { checkPassphrase } from '../services/cloud/vault';
import { exportBackup } from '../services/files';
import { confirm, notify, useApp } from '../state/app';
import { useCloud } from '../state/cloud';
import * as sel from '../state/selectors';
import { space } from '../theme';

const INCLUDED = 'Your profile, weigh-ins, measurements, workouts, sets, machines, food, check-ins, wins, rhythm, health and safety settings, and preferences.';
const LEFT_OUT = 'Progress photos and reminder bookkeeping stay on each device.';

export default function BackupSetup() {
  const { s, store, attempt, demo } = useApp();
  const cloud = useCloud();
  const router = useRouter();
  const [agree, setAgree] = useState(false);
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(false);
  const account = cloud.account;
  const working = !!sel.activeSession(s);
  const unlocking = cloud.backup === 'locked' && !fresh;

  const go = async (task: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };
  const create = () => go(async () => {
    if (!agree) throw new Error('Turn on “Back up my FitBritt data” first.');
    const problem = checkPassphrase(pass);
    if (problem) throw new Error(problem);
    if (pass !== again) throw new Error('The two passphrases don’t match.');
    await setUpBackup(store, account!.id, pass);
    await cloud.refresh();
    notify('Backup is on', 'Everything was encrypted on this device before it was sent. Keep your passphrase somewhere safe.');
    router.back();
  });
  const unlock = () => go(async () => {
    if (!pass) throw new Error('Enter the passphrase you chose for this backup.');
    const r = await unlockBackup(store, account!.id, pass);
    await cloud.refresh();
    notify('Synced', r.pulled ? 'Your backup and this device are combined. Nothing was deleted.' : 'This device is up to date with your backup.');
    router.back();
  });
  const startOver = async () => {
    if (!(await confirm('Start a new backup?', 'This deletes the encrypted backup in your account, which nobody can open without its passphrase. Then you can make a new one from this device. Other devices will need the new passphrase.', 'Continue', true))) return;
    if (!(await confirm('Delete the old backup?', 'Anything that exists only in that backup will be lost. What’s on this device is kept.', 'Delete it', true))) return;
    if (await attempt(() => removeBackup(account!.id))) { setFresh(true); setPass(''); await cloud.refresh(); }
  };

  if (!account) return <Page modal title="Backup"><Txt color="muted" style={{ marginTop: space.l }}>Sign in first.</Txt></Page>;
  if (demo) return <Page modal title="Backup"><Txt color="muted" style={{ marginTop: space.l }}>Leave demo mode first. Demo data is never backed up.</Txt></Page>;
  if (working) return <Page modal title="Backup"><Txt color="muted" style={{ marginTop: space.l }}>Finish your workout first. Nothing changes while you train.</Txt></Page>;

  if (unlocking) {
    return (
      <Page modal title="Unlock your backup" subtitle="Enter the passphrase you chose when you set it up." footer={
        <>
          <Button title={busy ? 'Unlocking…' : 'Unlock and sync'} disabled={busy} onPress={unlock} />
          <Button kind="quiet" title="Forgot it? Start a new backup" disabled={busy} onPress={startOver} />
        </>
      }>
        <View style={{ marginTop: space.xl, gap: space.l }}>
          <Field label="Passphrase" value={pass} onChangeText={(t) => { setPass(t); setError(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
            autoComplete="current-password" textContentType="password" error={error} returnKeyType="go" onSubmitEditing={unlock} autoFocus />
          <Txt v="small" color="muted">What’s on this device and what’s in your backup are combined. Nothing is deleted, and a copy of this device’s data is kept first (Your data → Earlier copies).</Txt>
        </View>
      </Page>
    );
  }

  return (
    <Page modal title="Encrypted backup" subtitle="Your data is locked on this device before anything is sent. The server only ever holds the locked copy." footer={
      <Button title={busy ? 'Encrypting…' : 'Encrypt and back up'} disabled={busy || !agree} onPress={create} />
    }>
      <View style={{ marginTop: space.xl, gap: space.l }}>
        {PREVIEW && (
          <Panel tone="raised" style={{ gap: space.xs }}>
            <Txt v="strong" color="warmText">Preview: sample data only</Txt>
            <Txt v="small" color="muted">Don’t back up your real information from this test version until you’ve approved moving it.</Txt>
          </Panel>
        )}
        <Panel style={{ gap: space.s }}>
          <Txt v="strong">What’s included</Txt>
          <Txt v="small" color="muted">{INCLUDED}</Txt>
          <Txt v="small" color="muted">{LEFT_OUT}</Txt>
        </Panel>
        <Panel style={{ gap: space.s }}>
          <Txt v="strong">Before anything is sent</Txt>
          <Txt v="small" color="muted">FitBritt keeps a full copy on this device (Your data → Earlier copies). You can also save your own backup file first.</Txt>
          <Button kind="secondary" title="Save a backup file first" onPress={() => { void attempt(() => exportBackup(s, true)); }} />
        </Panel>
        <ToggleRow title="Back up my FitBritt data" detail="Off until you turn it on. You can delete the backup any time." value={agree} onChange={setAgree} last />
        <Field label="Choose a passphrase" value={pass} onChangeText={(t) => { setPass(t); setError(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete="new-password" textContentType="newPassword" hint="At least 10 characters. A short sentence is easy to remember and hard to guess." />
        <Field label="Type it again" value={again} onChangeText={(t) => { setAgain(t); setError(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete="new-password" textContentType="newPassword" error={error} returnKeyType="go" onSubmitEditing={create} />
        <Panel tone="raised" style={{ gap: space.xs }}>
          <Txt v="strong" color="warmText">Nobody can reset it</Txt>
          <Txt v="small" color="muted">Not FitBritt, not Supabase. If you forget it, the backup can’t be opened. Your data on this device is never affected. Your phone’s Passwords app is a good place to keep it.</Txt>
        </Panel>
      </View>
    </Page>
  );
}
