import { useRouter } from 'expo-router';
import { Cloud, KeyRound, Laptop, Lock, ShieldCheck, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '../components/avatar';
import { Button, Page, Panel, Row, SavedField, Section, Txt } from '../components/ui';
import { formatDate, formatTime, minutesOfDay, toKey } from '../domain/dates';
import { deleteAccount, exportAccount, saveProfile, setPhoto, signOut } from '../services/cloud/account';
import { CLOUD, PREVIEW } from '../services/cloud/config';
import { saveJson } from '../services/files';
import { pickAvatar } from '../services/avatar';
import { confirm, notify, useApp } from '../state/app';
import { useCloud } from '../state/cloud';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';

const when = (iso: string) => { const d = new Date(iso); return `${formatDate(toKey(d), 'medium')}, ${formatTime(minutesOfDay(d))}`; };

export default function AccountScreen() {
  const cloud = useCloud();
  const router = useRouter();
  if (!CLOUD) return <Page title="Account"><Txt color="muted" style={{ marginTop: space.l }}>Accounts aren’t available in this version of FitBritt.</Txt></Page>;
  if (!cloud.ready) return <Page title="Account"><Txt color="muted" style={{ marginTop: space.l }}>One moment…</Txt></Page>;
  if (!cloud.account) return <SignedOut onSignIn={() => router.push('/sign-in')} />;
  return <SignedIn />;
}

function Benefit({ icon: Icon, title, body }: { icon: typeof Cloud; title: string; body: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.m }}>
      <Icon size={22} color={c.accentText} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}><Txt v="strong">{title}</Txt><Txt v="small" color="muted">{body}</Txt></View>
    </View>
  );
}

function SignedOut({ onSignIn }: { onSignIn: () => void }) {
  return (
    <Page title="Your account" subtitle="Optional. FitBritt works fully without one.">
      {PREVIEW && <PreviewNote />}
      <Panel style={{ marginTop: space.xl, gap: space.l }}>
        <Benefit icon={Lock} title="Encrypted backup" body="Locked on this device with a passphrase only you know, before anything is sent." />
        <Benefit icon={Laptop} title="More than one device" body="Your phone and another browser stay in step." />
        <Benefit icon={Users} title="Gym Ratz" body="Train with a partner. Coming next." />
      </Panel>
      <View style={{ marginTop: space.xl, gap: space.m }}>
        <Button title="Sign in or create an account" onPress={onSignIn} />
        <Txt v="small" color="muted">Without an account, everything stays on this device, exactly as it is now. Signing in doesn’t upload anything by itself.</Txt>
      </View>
    </Page>
  );
}

function PreviewNote() {
  return (
    <Panel tone="raised" style={{ marginTop: space.l, gap: space.xs }}>
      <Txt v="strong" color="warmText">Preview version</Txt>
      <Txt v="small" color="muted">For testing accounts. Use sample data here, not your own, until you’ve approved moving your real information.</Txt>
    </Panel>
  );
}

function SignedIn() {
  const { attempt, s } = useApp();
  const cloud = useCloud();
  const router = useRouter();
  const account = cloud.account!;
  const [busy, setBusy] = useState(false);
  const name = cloud.profile?.displayName ?? '';
  const working = !!sel.activeSession(s);

  const changePhoto = () => attempt(async () => {
    const blob = await pickAvatar();
    if (!blob) return;
    setBusy(true);
    try { await setPhoto(account.id, blob, cloud.profile?.photoPath ?? null); await cloud.refresh(); } finally { setBusy(false); }
  });
  const removePhoto = () => attempt(async () => { await setPhoto(account.id, null, cloud.profile?.photoPath ?? null); await cloud.refresh(); });
  const download = () => attempt(async () => { await saveJson(`fitbritt-account-${toKey(new Date())}.json`, await exportAccount()); });
  const leave = async () => {
    if (!(await confirm('Sign out?', 'Your data stays on this device and keeps working. Sign in again any time to pick up syncing.', 'Sign out'))) return;
    if (await attempt(async () => { await signOut(); })) router.replace('/profile');
  };
  const remove = async () => {
    if (!(await confirm('Delete your account?', 'This deletes your account, profile, photo and encrypted backup from the server. Everything on this device stays, and FitBritt keeps working without an account.', 'Continue', true))) return;
    if (!(await confirm('Are you sure?', 'This can’t be undone. Other devices signed in to this account will be signed out.', 'Delete my account', true))) return;
    if (await attempt(() => deleteAccount(account.id))) { await cloud.refresh(); notify('Account deleted', 'Everything on this device is still here.'); router.replace('/profile'); }
  };

  return (
    <Page title="Your account">
      {PREVIEW && <PreviewNote />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l, marginTop: space.xl }}>
        <Avatar name={name || account.email} uri={cloud.photo} size={84} />
        <View style={{ flex: 1, gap: space.xs }}>
          <Txt v="heading" numberOfLines={1}>{name || 'No name yet'}</Txt>
          <Txt v="small" color="muted" numberOfLines={1}>{account.email}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.s, marginTop: space.l }}>
        <Button kind="secondary" title={busy ? 'Saving…' : cloud.photo ? 'Change photo' : 'Add a photo'} disabled={busy} onPress={changePhoto} style={{ flex: 1 }} />
        {cloud.photo && <Button kind="quiet" title="Remove" onPress={removePhoto} />}
      </View>

      <Section title="Profile">
        <SavedField key={name} label="Display name" initial={name} maxLength={40} hint="What a Gym Ratz partner sees. Nobody can search for it."
          onSave={(text) => { if (text.trim() && text.trim() !== name) void attempt(async () => { await saveProfile(account.id, { displayName: text }); await cloud.refresh(); }); }} />
        <Txt v="small" color="muted">Your photo is private. Only a partner you accept will ever see it.</Txt>
      </Section>

      <BackupSection working={working} onSetUp={() => router.push('/backup-setup')} />

      <Section title="Your account data" gap={0}>
        <Row icon={ShieldCheck} title="Download my account data" detail="Everything the server holds about you" onPress={download} />
        <Row icon={KeyRound} title="Sign out" detail="Keeps your data on this device" onPress={leave} last />
      </Section>
      <Section title="Delete account">
        <Txt v="small" color="muted">Removes your account and everything stored with it. FitBritt keeps working on this device.</Txt>
        <Button kind="secondary" title="Delete my account" onPress={remove} />
      </Section>
      <Txt v="caption" color="muted" style={{ marginTop: space.xl }}>Accounts are run on Supabase. FitBritt never sees or stores your passphrase.</Txt>
    </Page>
  );
}

function BackupSection({ working, onSetUp }: { working: boolean; onSetUp: () => void }) {
  const cloud = useCloud();
  const { backup, sync, link } = cloud;
  if (link === 'other') {
    return (
      <Section title="Backup and sync">
        <Panel tone="raised" style={{ gap: space.s }}>
          <Txt v="strong" color="warmText">This device belongs to another account</Txt>
          <Txt v="small" color="muted">The data on this device was backed up to a different FitBritt account, so it won’t be mixed into this one. Sign out, then sign in with that account.</Txt>
        </Panel>
      </Section>
    );
  }
  if (backup === 'unsupported') return <Section title="Backup and sync"><Txt color="muted">Encrypted backup works in the web app for now.</Txt></Section>;
  if (backup === 'unknown') return <Section title="Backup and sync"><Txt color="muted">Checking your backup…</Txt></Section>;
  if (backup === 'none' || backup === 'locked') {
    return (
      <Section title="Backup and sync">
        <Txt color="muted">{backup === 'none'
          ? 'Off. Nothing from this device has been uploaded. When you turn it on, your data is encrypted here first, with a passphrase only you know.'
          : 'Your account has an encrypted backup. Enter its passphrase to sync this device with it.'}</Txt>
        <Button title={backup === 'none' ? 'Set up encrypted backup' : 'Unlock and sync'} onPress={onSetUp} />
      </Section>
    );
  }
  const status = sync.state === 'syncing' ? 'Syncing…'
    : sync.state === 'waiting' || working ? 'Waiting until your workout is done.'
      : sync.state === 'error' ? sync.message
        : sync.at ? `Up to date. Last synced ${when(sync.at)}.` : 'On.';
  return (
    <Section title="Backup and sync">
      <Row icon={Cloud} title="Encrypted backup is on" detail={status} />
      <Txt v="small" color="muted">Changes sync a few seconds after you make them, and whenever you open FitBritt. Progress photos and reminder settings stay on each device.</Txt>
      <Button kind="secondary" title={sync.state === 'syncing' ? 'Syncing…' : 'Sync now'} disabled={sync.state === 'syncing' || working} onPress={() => { void cloud.syncNow(); }} />
    </Section>
  );
}
