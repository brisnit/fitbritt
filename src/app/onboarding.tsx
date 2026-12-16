import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark, Wordmark } from '../components/brand';
import { DietQuestions, HealthQuestions, splitList } from '../components/healthForm';
import { Button, Field, IconButton, MultiChoices, Rise, Segments, TimeRow, Txt } from '../components/ui';
import { EQUIPMENT } from '../content/exercises';
import { DEFAULT_HEALTH, DEFAULT_PREFERENCES } from '../data/defaults';
import { weekStart, daysBetween, WEEKDAYS } from '../domain/dates';
import { hasHealthFlag, isCleared } from '../domain/safety';
import type { HealthRestrictions, Units, UserPreferences } from '../domain/types';
import { CM_PER_IN, parseWeight, weightUnit } from '../domain/units';
import { requestPermission } from '../services/notifications';
import { useApp } from '../state/app';
import { GUTTER, space, useTheme } from '../theme';

const STEPS = ['welcome', 'you', 'weight', 'health', 'gym', 'food', 'day', 'reminders'] as const;

export default function Onboarding() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { actions, attempt, setDemo } = useApp();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({ name: '', age: '', feet: '', inches: '', cm: '', weight: '', start: '', goal: '', milestone: '', likes: '', dislikes: '' });
  const [p, setP] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [h, setH] = useState<HealthRestrictions>(DEFAULT_HEALTH);
  const edit = (key: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [key]: v })); setErrors({}); };
  const pref = (x: Partial<UserPreferences>) => setP((old) => ({ ...old, ...x }));
  const id = STEPS[step];
  const unit = weightUnit(p.units);
  const kg = (t: string) => { const r = t.trim() ? parseWeight(t, p.units) : null; return r && 'kg' in r ? r.kg : null; };

  const validate = (): Record<string, string> => {
    const out: Record<string, string> = {};
    if (id === 'you') {
      if (!f.name.trim()) out.name = 'What should we call you?';
      const age = Number(f.age);
      if (f.age && (!Number.isInteger(age) || age < 18 || age > 110)) out.age = 'FitBritt is made for adults, 18 and up.';
    }
    if (id === 'weight') for (const key of ['weight', 'start', 'goal', 'milestone'] as const) {
      const r = f[key].trim() ? parseWeight(f[key], p.units) : null;
      if (r && 'error' in r) out[key] = r.error;
    }
    return out;
  };
  const next = () => {
    const found = validate();
    setErrors(found);
    if (!Object.keys(found).length) setStep(step + 1);
  };
  const height = p.units === 'metric' ? Number(f.cm) || null : f.feet ? (Number(f.feet) * 12 + (Number(f.inches) || 0)) * CM_PER_IN || null : null;

  const finish = async (reminders: boolean) => {
    setBusy(true);
    await attempt(async () => {
      if (reminders && (await requestPermission()) === 'granted') await actions.updateNotificationPrefs({ enabled: true });
      const milestone = kg(f.milestone);
      await actions.completeOnboarding({
        profile: { firstName: f.name.trim(), age: f.age ? Number(f.age) : null, heightCm: height, startingKg: kg(f.start) ?? kg(f.weight), goalKg: kg(f.goal) },
        prefs: { ...p, foodLikes: splitList(f.likes), foodDislikes: splitList(f.dislikes) }, health: h, currentKg: kg(f.weight), milestoneKg: milestone ? [milestone] : [],
      });
      const today = actions.todayKey();
      await actions.planMeals(today, 7 - daysBetween(weekStart(today), today));
      router.replace('/');
    });
    setBusy(false);
  };

  const titles: Record<(typeof STEPS)[number], [string, string]> = {
    welcome: ['', ''], you: ['First, the basics', 'Only your name is needed. You can fill in the rest any time.'],
    weight: ['Where you are today', 'All optional. It stays on this phone, and you can hide weight completely.'],
    health: ['Your health', 'This keeps suggestions sensible. Skip anything that doesn’t apply.'],
    gym: ['Your gym days', 'Three is a great number. Change it whenever life does.'], food: ['Food you like', 'No calories, no macros. Just meals that fit you.'],
    day: ['The shape of your day', 'Rough times are fine.'], reminders: ['A few gentle nudges', 'Three a day at most, to start. They say only “You have a reminder” on your lock screen until you change that.'],
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {step > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingRight: GUTTER, paddingLeft: GUTTER - 12 }}>
          <IconButton icon={ChevronLeft} label="Back" onPress={() => setStep(step - 1)} />
          <View accessible accessibilityLabel={`Step ${step} of ${STEPS.length - 1}`} style={{ flex: 1, flexDirection: 'row', gap: 5 }}>
            {STEPS.slice(1).map((x, i) => <View key={x} style={{ flex: 1, height: 6, borderRadius: 2, backgroundColor: i < step ? c.accent : c.raised }} />)}
          </View>
        </View>
      )}
      <ScrollView key={id} contentContainerStyle={{ padding: GUTTER, flexGrow: 1, gap: space.xl }} keyboardShouldPersistTaps="handled">
        {id === 'welcome' ? (
          <View style={{ flex: 1, justifyContent: 'space-between', paddingTop: space.xxl }}>
            <Wordmark height={26} />
            <View style={{ gap: space.l }}>
              <BrandMark size={120} />
              <Txt v="hero" style={{ marginTop: space.l }}>Bit by bit.</Txt>
              <Txt style={{ fontSize: 20, lineHeight: 28 }}>Know what to eat, what to lift and what’s next. Have a bad day without losing your place.</Txt>
            </View>
            <View />
          </View>
        ) : (
          <Rise style={{ gap: space.xl }}>
            <View style={{ gap: space.s }}><Txt v="display" accessibilityRole="header">{titles[id][0]}</Txt><Txt color="muted">{titles[id][1]}</Txt></View>
            {id === 'you' && <>
              <Field label="First name" value={f.name} onChangeText={edit('name')} error={errors.name} autoComplete="given-name" textContentType="givenName" autoCapitalize="words" returnKeyType="done" />
              <Segments<Units> options={[{ id: 'imperial', label: 'Pounds and feet' }, { id: 'metric', label: 'Kilos and cm' }]} value={p.units} onChange={(units) => pref({ units })} />
              <Field label="Age" value={f.age} onChangeText={edit('age')} keyboardType="number-pad" maxLength={3} error={errors.age} />
              {p.units === 'metric' ? <Field label="Height" suffix="cm" value={f.cm} onChangeText={edit('cm')} keyboardType="number-pad" maxLength={3} />
                : <View style={{ flexDirection: 'row', gap: space.m }}>
                  <View style={{ flex: 1 }}><Field label="Height" suffix="ft" value={f.feet} onChangeText={edit('feet')} keyboardType="number-pad" maxLength={1} /></View>
                  <View style={{ flex: 1 }}><Field label=" " accessibilityLabel="Height, inches" suffix="in" value={f.inches} onChangeText={edit('inches')} keyboardType="number-pad" maxLength={2} /></View>
                </View>}
            </>}
            {id === 'weight' && <>
              <Field label="Current weight" suffix={unit} value={f.weight} onChangeText={edit('weight')} keyboardType="decimal-pad" maxLength={6} error={errors.weight} />
              <Field label="Starting weight, if it was different" suffix={unit} value={f.start} onChangeText={edit('start')} keyboardType="decimal-pad" maxLength={6} error={errors.start} />
              <Field label="First milestone" suffix={unit} value={f.milestone} onChangeText={edit('milestone')} keyboardType="decimal-pad" maxLength={6} error={errors.milestone} hint="Somewhere close. Your first 5, 10, 25 and 50 lb are already set up." />
              <Field label="Long-term goal" suffix={unit} value={f.goal} onChangeText={edit('goal')} keyboardType="decimal-pad" maxLength={6} error={errors.goal} />
            </>}
            {id === 'health' && <>
              <HealthQuestions h={h} set={(x) => setH((old) => ({ ...old, ...x }))} />
              <Field label="Limits from your clinician (optional)" value={h.clinicianNotes} onChangeText={(clinicianNotes) => setH({ ...h, clinicianNotes })} multiline placeholder="For example: nothing overhead, stop if lightheaded" />
              {hasHealthFlag(h) && !isCleared(h) && <Txt v="small" color="warmText">Workout suggestions will stay off for now. You can still log gym visits, and change this later.</Txt>}
            </>}
            {id === 'gym' && <>
              <MultiChoices options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ id: d, label: WEEKDAYS[d].slice(0, 3) }))} value={p.workoutDays} onChange={(workoutDays) => pref({ workoutDays })} />
              <TimeRow label="Usual time" value={p.workoutTime} onChange={(workoutTime) => pref({ workoutTime })} />
              <Field label="Gym name (optional)" value={p.gymName} onChangeText={(gymName) => pref({ gymName })} />
              <View style={{ gap: space.m }}><Txt v="strong">Which machines does it have?</Txt><Txt v="small" color="muted">Leave this empty if you’re not sure. Everything stays available.</Txt>
                <MultiChoices options={EQUIPMENT.map((e) => ({ id: e, label: e.replace(/ machine$/, '') }))} value={p.equipment} onChange={(equipment) => pref({ equipment })} /></View>
            </>}
            {id === 'food' && <>
              <Field label="Foods you love" value={f.likes} onChangeText={edit('likes')} placeholder="Chicken, tacos, avocado" hint="Separate with commas" />
              <Field label="Foods you don’t" value={f.dislikes} onChangeText={edit('dislikes')} placeholder="Mushrooms, tuna" hint="Separate with commas" />
              <DietQuestions h={h} set={(x) => setH((old) => ({ ...old, ...x }))} />
            </>}
            {id === 'day' && <View>
              {([['wakeTime', 'Wake up'], ['breakfastTime', 'Breakfast'], ['lunchTime', 'Lunch'], ['dinnerTime', 'Dinner'], ['sweetTime', 'Something sweet'], ['eveningTime', 'Evening check-in'], ['bedTime', 'Bedtime']] as const).map(([key, label]) => (
                <TimeRow key={key} label={label} value={p[key]} onChange={(v) => pref({ [key]: v })} />
              ))}
            </View>}
            {id === 'reminders' && <Txt>You’ll get a nudge for your workout, dinner and an evening check-in. Anything you’ve already done is cancelled automatically.</Txt>}
          </Rise>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: space.m, paddingBottom: Math.max(insets.bottom, space.l), gap: space.s }}>
        {id === 'welcome' ? <>
          <Button big title="Let’s set it up" onPress={() => setStep(1)} />
          <Button kind="quiet" title="Look around with sample data" onPress={() => { void attempt(() => setDemo(true)); }} />
        </> : id === 'reminders' ? <>
          <Button title="Turn on reminders" disabled={busy} onPress={() => finish(true)} />
          <Button kind="quiet" title="Not now" disabled={busy} onPress={() => finish(false)} />
        </> : <Button title="Continue" onPress={next} />}
      </View>
    </KeyboardAvoidingView>
  );
}
