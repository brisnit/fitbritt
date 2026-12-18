import { useRouter } from 'expo-router';
import { Bell, BellRing, CalendarDays, Clock, Database, HeartPulse, Moon, Ruler, Salad, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, SavedField, Page, Row, Section, Segments, ToggleRow, Txt } from '../components/ui';
import { shortVersion, UPDATE_TEXT, useUpdate } from '../components/update';
import type { ThemeMode, Units } from '../domain/types';
import { CM_PER_IN, formatHeight, formatNumber, parseWeight, toDisplayWeight, weightUnit } from '../domain/units';
import { CLOUD } from '../services/cloud/config';
import { applyUpdate, checkForUpdates, WEB } from '../services/platform';
import { useCloud } from '../state/cloud';
import { notify, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Profile() {
  const { s, actions, attempt, demo, setDemo } = useApp();
  const router = useRouter();
  const p = sel.profile(s); const prefs = sel.prefs(s);
  const cloud = useCloud();
  const weight = (key: 'startingKg' | 'goalKg') => (text: string) => {
    if (!text.trim()) { void attempt(() => actions.updateProfile({ [key]: null })); return; }
    const r = parseWeight(text, prefs.units);
    if ('error' in r) notify('Check that number', r.error); else void attempt(() => actions.updateProfile({ [key]: r.kg }));
  };
  const height = (text: string) => {
    const nums = text.match(/[\d.]+/g)?.map(Number) ?? [];
    const cm = prefs.units === 'metric' ? nums[0] : ((nums[0] ?? 0) * 12 + (nums[1] ?? 0)) * CM_PER_IN;
    if (cm >= 100 && cm <= 250) void attempt(() => actions.updateProfile({ heightCm: cm })); else if (text.trim()) notify('Check that height', prefs.units === 'metric' ? 'Enter it in centimeters, like 180.' : 'Enter feet and inches, like 5 11.');
  };
  const shown = (kg: number | null) => (kg === null ? '' : formatNumber(toDisplayWeight(kg, prefs.units)));
  return (
    <Page title={p.firstName || 'Your profile'}>
      {demo && <View style={{ marginTop: space.l }}><Button kind="warm" title="Leave demo mode" onPress={() => attempt(async () => { await setDemo(false); router.replace('/'); })} /></View>}
      <Section gap={0}>
        {CLOUD && <Row icon={UserRound} title="Account" detail={cloud.account ? cloud.profile?.displayName ?? cloud.account.email : 'Optional. Backup, sync and Gym Ratz'} onPress={() => router.push('/account')} />}
        <Row icon={CalendarDays} title="My Weekly Rhythm" detail="Each day of the week, its own plan" onPress={() => router.push('/rhythm')} />
        <Row icon={Moon} title={sel.restSettings(s).wording === 'shabbat' ? 'Shabbat Mode' : 'Weekly rest'} detail={sel.restSettings(s).enabled ? 'On' : 'Off'} onPress={() => router.push('/rest')} />
        <Row icon={Clock} title="Schedule" detail="Weekly goal, gym days, meals and sleep" onPress={() => router.push('/schedule')} />
        <Row icon={Bell} title="Reminders" onPress={() => router.push('/notifications')} />
        <Row icon={BellRing} title="Test reminders" detail="Send one in 10 seconds" onPress={() => router.push('/test-reminders')} />
        <Row icon={HeartPulse} title="Health and safety" onPress={() => router.push('/health')} />
        <Row icon={Ruler} title="Train within my range" onPress={() => router.push('/range')} />
        <Row icon={Salad} title="Food preferences" onPress={() => router.push('/food-preferences')} />
        <Row icon={Database} title="Your data" detail="Back up, restore or erase" onPress={() => router.push('/data')} last />
      </Section>
      <Section title="About you">
        <SavedField label="First name" initial={p.firstName} onSave={(text) => { const firstName = text.trim(); if (firstName) void attempt(() => actions.updateProfile({ firstName })); }} />
        <SavedField label="Age" initial={sel.currentAge(s, actions.todayKey())?.toString() ?? ''} keyboardType="number-pad" onSave={(text) => { const age = Number(text); if (age >= 18 && age <= 110) void attempt(() => actions.updateProfile({ age })); }} />
        <SavedField key={`h${prefs.units}`} label="Height" initial={p.heightCm ? formatHeight(p.heightCm, prefs.units) : ''} onSave={(text) => height(text)} keyboardType="numbers-and-punctuation" />
        {!prefs.hideWeight && <><SavedField key={`s${prefs.units}`} label="Starting weight" suffix={weightUnit(prefs.units)} initial={shown(p.startingKg)} keyboardType="decimal-pad" onSave={(text) => weight('startingKg')(text)} />
          <SavedField key={`g${prefs.units}`} label="Long-term goal" suffix={weightUnit(prefs.units)} initial={shown(p.goalKg)} keyboardType="decimal-pad" onSave={(text) => weight('goalKg')(text)} /></>}
      </Section>
      <Section title="Display">
        <Segments<ThemeMode> options={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }, { id: 'system', label: 'Match phone' }]} value={prefs.theme} onChange={(theme) => attempt(() => actions.updatePrefs({ theme }))} />
        <Segments<Units> options={[{ id: 'imperial', label: 'Pounds and feet' }, { id: 'metric', label: 'Kilos and cm' }]} value={prefs.units} onChange={(units) => attempt(() => actions.updatePrefs({ units }))} />
        <View><ToggleRow title="Hide weight" detail="Focus on habits. Your history is kept." value={prefs.hideWeight} onChange={(hideWeight) => attempt(() => actions.updatePrefs({ hideWeight }))} last={WEB} />{!WEB && <ToggleRow title="Vibration" value={prefs.haptics} onChange={(haptics) => attempt(() => actions.updatePrefs({ haptics }))} last />}</View>
      </Section>
      {WEB && <AppVersion />}
      <Txt v="caption" color="muted" style={{ marginTop: space.xl }}>FitBritt supports habits and fitness. It isn’t a medical device and can’t clear you for exercise.</Txt>
    </Page>
  );
}

/** Which version is on this device, which is live, and a way to check by hand. */
function AppVersion() {
  const { s, attempt } = useApp();
  const update = useUpdate();
  const [busy, setBusy] = useState(false);
  const working = !!sel.activeSession(s);
  const checked = update.checkedAt ? new Date(update.checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null;
  const behind = !!update.latest && !!update.installed && update.latest !== update.installed;
  const check = () => { setBusy(true); void checkForUpdates().finally(() => setBusy(false)); };
  return (
    <Section title="App version">
      <View accessible accessibilityLabel={`Installed version ${shortVersion(update.installed)}${update.latest ? `. Latest version ${shortVersion(update.latest)}` : ''}. ${UPDATE_TEXT[update.status]}`} style={{ gap: space.xs }}>
        <Txt>Installed: <Txt v="strong">{shortVersion(update.installed)}</Txt>{update.built ? <Txt color="muted">{`, built ${update.built}`}</Txt> : null}</Txt>
        <Txt>Latest: <Txt v="strong">{update.latest ? shortVersion(update.latest) : 'not checked'}</Txt>{update.latest && !behind && update.installed ? <Txt color="muted"> (same)</Txt> : null}</Txt>
        <Txt v="small" color="muted">{UPDATE_TEXT[update.status]}{checked && update.status !== 'checking' ? ` Last checked at ${checked}.` : ''}</Txt>
      </View>
      {update.status === 'ready' && (working
        ? <Txt v="small" color="muted">You’re in the middle of a workout. The update will wait until you finish.</Txt>
        : <Button title="Update now" onPress={() => { void attempt(async () => { if (!applyUpdate()) throw new Error('Finish or stop your workout first, then update.'); }); }} />)}
      <Button kind="secondary" title={busy || update.status === 'checking' ? 'Checking…' : 'Check for updates'} disabled={busy || update.status === 'checking'} onPress={check} />
      <Txt v="caption" color="muted">Updates only replace the app itself. Your data, workout history and settings stay on this device untouched.</Txt>
    </Section>
  );
}
