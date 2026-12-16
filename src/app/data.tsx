import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Page, Section, ToggleRow, Txt } from '../components/ui';
import { encrypted } from '../services/database';
import { exportBackup, importBackup } from '../services/files';
import { confirm, notify, useApp } from '../state/app';

export default function Data() {
  const { s, store, attempt, demo, setDemo, eraseEverything } = useApp();
  const router = useRouter();
  const [photos, setPhotos] = useState(true);
  const restore = async () => {
    if (!(await confirm('Restore from a backup?', 'Everything in FitBritt now is replaced by what’s in the file.', 'Choose a file'))) return;
    await attempt(async () => { if (await importBackup(store)) { notify('Restored', 'Welcome back. Everything’s in place.'); router.dismissTo('/'); } });
  };
  const erase = async () => {
    if (!(await confirm('Erase everything?', 'This deletes your profile, history and photos from this phone. Make a backup first if you might want them.', 'Continue', true))) return;
    if (!(await confirm('Are you sure?', 'There’s no way to undo this.', 'Erase everything', true))) return;
    await attempt(async () => { await eraseEverything(); router.replace('/onboarding'); });
  };
  return (
    <Page title="Your data" subtitle="Everything lives on this phone. There’s no account, and nothing is uploaded.">
      <Section title="Back up"><Txt color="muted">Saves one file you can keep in Files or iCloud Drive. The file isn’t encrypted, so store it somewhere private.</Txt><ToggleRow title="Include photos" value={photos} onChange={setPhotos} last /><Button title="Export a backup" onPress={() => attempt(() => exportBackup(s, photos))} /><Button kind="secondary" title="Restore from a backup" onPress={restore} /></Section>
      <Section title="On this phone"><Txt color="muted">{encrypted ? 'Your database is encrypted, with its key in your phone’s secure storage.' : 'This build relies on your phone’s own protection, so keep a passcode on. The installed version of FitBritt adds its own encryption. Expo Go can’t.'}</Txt></Section>
      <Section title="Demo mode"><Txt color="muted">Look around with made-up data. Yours is kept separately and isn’t touched.</Txt><Button kind="secondary" title={demo ? 'Leave demo mode' : 'Try demo mode'} onPress={() => attempt(async () => { await setDemo(!demo); router.replace('/'); })} /></Section>
      <Section title="Start fresh"><Button kind="secondary" title="Erase all my data" onPress={erase} /></Section>
    </Page>
  );
}
