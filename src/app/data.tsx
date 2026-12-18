import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Page, Row, Section, ToggleRow, Txt } from '../components/ui';
import type { SafetyCopy } from '../data/webStore';
import { formatDate, formatTime, minutesOfDay, toKey } from '../domain/dates';
import { encrypted, listCopies, restoreCopy, storageStatus, type StorageStatus } from '../services/database';
import { exportBackup, importBackup } from '../services/files';
import { installHelp, WEB } from '../services/platform';
import { confirm, notify, useApp } from '../state/app';
import { useCloud } from '../state/cloud';

const WHY: Record<SafetyCopy['reason'], string> = { daily: 'Saved automatically', restore: 'Before a restore', update: 'Before an update', account: 'Before your account backup' };
const when = (iso: string) => { const d = new Date(iso); return `${formatDate(toKey(d), 'medium')}, ${formatTime(minutesOfDay(d))}`; };

export default function Data() {
  const { s, store, attempt, demo, setDemo, eraseEverything } = useApp();
  const router = useRouter();
  const cloud = useCloud();
  const synced = cloud.backup === 'on';
  const [photos, setPhotos] = useState(true);
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [copies, setCopies] = useState<SafetyCopy[]>([]);
  const refresh = () => { storageStatus().then(setStatus, () => undefined); listCopies(store).then(setCopies, () => undefined); };
  useEffect(refresh, [s, store]);
  const done = () => { notify('Restored', 'Welcome back. Everything’s in place.'); router.dismissTo('/'); };
  const restore = async () => {
    if (!(await confirm('Restore from a backup?', `Everything in FitBritt now is replaced by what’s in the file.${synced ? ' Your account backup and other devices follow.' : ''}`, 'Choose a file'))) return;
    await attempt(async () => { if (await importBackup(store)) done(); });
  };
  const goBackTo = async (copy: SafetyCopy) => {
    if (!(await confirm(`Go back to ${when(copy.savedAt)}?`, 'What’s here now is kept as a copy first, so you can change your mind.', 'Go back'))) return;
    await attempt(async () => { await restoreCopy(store, copy.id); done(); });
  };
  const erase = async () => {
    if (!(await confirm('Erase everything?', `This deletes your profile, history and photos from this phone${WEB ? ', including earlier copies' : ''}.${cloud.account ? ' You’ll be signed out here. Your account and its backup are kept.' : ''} Make a backup first if you might want them.`, 'Continue', true))) return;
    if (!(await confirm('Are you sure?', 'There’s no way to undo this.', 'Erase everything', true))) return;
    await attempt(async () => { await eraseEverything(); router.replace('/onboarding'); });
  };
  const kept = encrypted ? 'Your database is encrypted, with its key in your phone’s secure storage.'
    : WEB ? 'Your data is saved inside this browser app, protected by your phone’s passcode. Deleting FitBritt from the Home Screen, or clearing website data, deletes it too. Only a backup file survives that.'
      : 'This build relies on your phone’s own protection, so keep a passcode on. The installed version of FitBritt adds its own encryption. Expo Go can’t.';
  return (
    <Page title="Your data" subtitle={synced ? "Everything lives on this phone. An encrypted copy is kept in your account, and only your passphrase opens it." : "Everything lives on this phone. Nothing is uploaded."}>
      <Section title="Back up">
        {status && <Txt v="strong" color={status.lastBackup ? 'text' : 'warmText'}>{status.lastBackup ? `Last backup: ${when(status.lastBackup)}` : 'You haven’t made a backup yet.'}</Txt>}
        <Txt color="muted">Saves one file you can keep in Files or iCloud Drive. The file isn’t encrypted, so store it somewhere private.</Txt><ToggleRow title="Include photos" value={photos} onChange={setPhotos} last /><Button title="Export a backup" onPress={() => attempt(async () => { await exportBackup(s, photos); refresh(); })} /><Button kind="secondary" title="Restore from a backup" onPress={restore} /></Section>
      <Section title="On this phone"><Txt color="muted">{kept}</Txt>
        {status && <Row title="Protected from automatic clearing" value={status.protected ? 'Yes' : 'Not promised'} detail={status.protected ? undefined : 'The browser may clear it if storage runs low, so back up often.'} last={!installHelp()} />}
        {WEB && installHelp() && <Row title="Add to your Home Screen" detail="Keeps your data safer, and opens full screen" onPress={() => router.push('/install')} last />}
      </Section>
      {copies.length > 0 && <Section title="Earlier copies" gap={0}><Txt color="muted">FitBritt keeps the last few here in case something goes wrong. They don’t replace a backup file.</Txt>
        {copies.map((copy, i) => <Row key={copy.id} title={when(copy.savedAt)} detail={WHY[copy.reason]} onPress={() => goBackTo(copy)} last={i === copies.length - 1} />)}
      </Section>}
      <Section title="Demo mode"><Txt color="muted">Look around with made-up data. Yours is kept separately and isn’t touched.</Txt><Button kind="secondary" title={demo ? 'Leave demo mode' : 'Try demo mode'} onPress={() => attempt(async () => { await setDemo(!demo); router.replace('/'); })} /></Section>
      <Section title="Start fresh"><Button kind="secondary" title="Erase all my data" onPress={erase} /></Section>
    </Page>
  );
}
