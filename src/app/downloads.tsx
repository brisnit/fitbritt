import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Button, Page, Row, Section, Txt } from '../components/ui';
import { DEMOS } from '../content/media';
import * as dl from '../services/downloads';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const TOTAL_KB = Object.values(DEMOS).reduce((n, d) => n + d.kb, 0);

/**
 * Manage Downloaded Exercises. On the web, clips download as you watch them and can be saved ahead of time
 * for a gym with poor signal. In the app they're built in, so there's nothing to download.
 */
export default function Downloads() {
  const { s, attempt } = useApp();
  const [saved, setSaved] = useState<Map<string, number>>(new Map());
  const [room, setRoom] = useState<{ used: number; quota: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const refresh = useCallback(() => { void dl.saved().then(setSaved); void dl.space().then(setRoom); }, []);
  useFocusEffect(refresh);

  if (dl.BUNDLED) {
    return (
      <Page modal title="Downloaded exercises" subtitle="Every demonstration is built into the app.">
        <Txt style={{ marginTop: space.l }}>All {Object.keys(DEMOS).length} video demonstrations come with the app, so they work offline without downloading anything.</Txt>
      </Page>
    );
  }
  if (!dl.supported()) {
    return <Page modal title="Downloaded exercises"><Txt style={{ marginTop: space.l }}>This browser can’t save demonstrations for offline use. They’ll still play while you’re online.</Txt></Page>;
  }

  const run = (label: string, ids: string[]) => attempt(async () => {
    setBusy(label); setMessage(null);
    const failed = await dl.download(ids, (done, total) => setBusy(`${label} ${done} of ${total}`));
    setBusy(null); refresh();
    setMessage(failed ? 'Some couldn’t download. Check your connection and try again.' : 'Saved. These will play without a connection.');
  });
  const templates = [...s.templates].sort((a, b) => a.position - b.position);
  const used = [...saved.values()].reduce((n, b) => n + b, 0);
  const withClips = (ids: string[]) => ids.filter((id) => DEMOS[id]);

  return (
    <Page modal title="Downloaded exercises" subtitle="Save demonstrations before you leave home, so they play at the gym even with no signal.">
      <Txt v="small" color="muted" style={{ marginTop: space.m }}>
        {saved.size} of {Object.keys(DEMOS).length} saved, using {mb(used)}.{room ? ` About ${mb(room.quota - room.used)} free on this device for FitBritt.` : ''} Clips you watch are saved automatically.
      </Txt>
      {message && <Txt v="small" color="accentText" style={{ marginTop: space.s }}>{message}</Txt>}

      <Section title="Your planned workouts" gap={0}>
        {templates.map((t, i) => {
          const ids = withClips(t.items.map((x) => x.exerciseId));
          const missing = ids.filter((id) => !saved.has(id));
          return <Row key={t.id} title={t.name} detail={ids.length ? (missing.length ? `${missing.length} of ${ids.length} videos not saved yet` : `All ${ids.length} videos saved`) : 'No videos for these exercises yet'}
            value={missing.length ? 'Save' : undefined} onPress={missing.length && !busy ? () => run(t.name, missing) : undefined} last={i === templates.length - 1} />;
        })}
      </Section>

      <View style={{ marginTop: space.l, gap: space.s }}>
        {busy ? <Txt color="muted">Saving {busy}…</Txt> : <Button kind="secondary" title={`Save all ${Object.keys(DEMOS).length} videos (about ${(TOTAL_KB / 1024).toFixed(1)} MB)`} disabled={saved.size === Object.keys(DEMOS).length} onPress={() => run('all', Object.keys(DEMOS))} />}
      </View>

      <Section title="Saved" gap={0}>
        {saved.size ? [...saved.entries()].map(([id, bytes], i, l) => (
          <Row key={id} title={sel.exerciseById(s, id)?.name ?? id} value={mb(bytes)} detail="Tap to remove" onPress={() => attempt(async () => { await dl.remove([id]); refresh(); })} last={i === l.length - 1} />
        )) : <Txt color="muted">Nothing saved yet.</Txt>}
      </Section>
      {saved.size > 0 && <Button style={{ marginTop: space.l }} kind="quiet" title="Remove all saved videos" onPress={() => attempt(async () => { await dl.remove(); refresh(); setMessage('Removed. They’ll download again when you watch them.'); })} />}
      <Txt v="small" color="muted" style={{ marginTop: space.l }}>These are the same public demonstration videos for everyone. None of your information is in them.</Txt>
    </Page>
  );
}
