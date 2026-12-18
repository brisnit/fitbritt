import { useRouter } from 'expo-router';
import { Bell, BellRing, Clock, Database, HeartPulse, Ruler, Salad } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, SavedField, Page, Row, Section, Segments, ToggleRow, Txt } from '../components/ui';
import type { ThemeMode, Units } from '../domain/types';
import { CM_PER_IN, formatHeight, formatNumber, parseWeight, toDisplayWeight, weightUnit } from '../domain/units';
import { WEB } from '../services/platform';
import { notify, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Profile() {
  const { s, actions, attempt, demo, setDemo } = useApp();
  const router = useRouter();
  const p = sel.profile(s); const prefs = sel.prefs(s);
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
      <Txt v="caption" color="muted" style={{ marginTop: space.xl }}>FitBritt supports habits and fitness. It isn’t a medical device and can’t clear you for exercise.</Txt>
    </Page>
  );
}
