import { seedDemo } from '../data/demo';
import { CLOUD, PREVIEW } from '../services/cloud/config';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark, Wordmark } from '../components/brand';
import { DietQuestions, HealthQuestions, splitList } from '../components/healthForm';
import { FormScroll } from '../components/formScroll';
import { LossPicker } from '../components/lossPicker';
import { Button, Field, IconButton, MultiChoices, Rise, Segments, TimeRow, Txt } from '../components/ui';
import { WeeklyGoal } from '../components/weeklyGoal';
import { EQUIPMENT } from '../content/exercises';
import { DEFAULT_HEALTH, DEFAULT_PREFERENCES } from '../data/defaults';
import { weekStart, daysBetween, WEEKDAYS } from '../domain/dates';
import { LOSS_PRESETS, planLoss, type LossChoice } from '../domain/milestones';
import { hasHealthFlag, isCleared } from '../domain/safety';
import type { HealthRestrictions, Units, UserPreferences } from '../domain/types';
import { CM_PER_IN, formatNumber, fromDisplayWeight, parseHeight, parseWeight, toDisplayWeight } from '../domain/units';
import { requestPermission } from '../services/notifications';
import { importBackup } from '../services/files';
import { installHelp, WEB } from '../services/platform';
import { confirm, notify, useApp } from '../state/app';
import { GUTTER, space, useTheme } from '../theme';

const STEPS = ['welcome', 'you', 'weight', 'health', 'gym', 'food', 'day', 'reminders'] as const;
/** The web app sets reminders up later, because they need a code there. */
const LAST = WEB ? STEPS.length - 2 : STEPS.length - 1;

export default function Onboarding() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store, actions, attempt, setDemo } = useApp();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({ name: '', age: '', feet: '', inches: '', cm: '', weight: '', start: '', goal: '', loss: '', likes: '', dislikes: '' });
  const [loss, setLoss] = useState<LossChoice>(null);
  const [p, setP] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [h, setH] = useState<HealthRestrictions>(DEFAULT_HEALTH);
  const edit = (key: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [key]: v })); setErrors({}); };
  const pref = (x: Partial<UserPreferences>) => setP((old) => ({ ...old, ...x }));
  const id = STEPS[step];
  const unit = p.units === 'metric' ? 'kg' : 'lbs';
  const kg = (t: string) => { const r = t.trim() ? parseWeight(t, p.units) : null; return r && 'kg' in r ? r.kg : null; };
  const plan = planLoss(loss, f.loss, kg(f.weight), kg(f.goal), p.units, unit);

  /** Going back to switch units converts what's already typed, so 420 lbs never turns into 420 kg. */
  const changeUnits = (units: Units) => {
    if (units === p.units) return;
    const convert = (t: string) => { const n = Number(t.replace(',', '.')); return t.trim() && Number.isFinite(n) ? formatNumber(toDisplayWeight(fromDisplayWeight(n, p.units), units)) : t; };
    const tall = parseHeight(f, p.units);
    const cm = 'cm' in tall ? tall.cm : null;
    const inches = cm === null ? null : Math.round(cm / CM_PER_IN);
    setF({ ...f, weight: convert(f.weight), start: convert(f.start), goal: convert(f.goal), loss: convert(f.loss),
      cm: cm === null ? '' : String(Math.round(cm)), feet: inches === null ? '' : String(Math.floor(inches / 12)), inches: inches === null ? '' : String(inches % 12) });
    if (typeof loss === 'number') setLoss(LOSS_PRESETS[units][LOSS_PRESETS[p.units].indexOf(loss)]);
    setErrors({});
    pref({ units });
  };

  const validate = (): Record<string, string> => {
    const out: Record<string, string> = {};
    if (id === 'you') {
      if (!f.name.trim()) out.name = 'What should we call you?';
      const age = Number(f.age);
      if (f.age.trim() && (!Number.isInteger(age) || age < 1 || age > 110)) out.age = 'Enter your age in years, like 41.';
      else if (f.age.trim() && age < 18) out.age = 'FitBritt is made for adults, 18 and up.';
      const tall = parseHeight(f, p.units);
      if ('error' in tall) out[tall.field] = tall.error;
    }
    if (id === 'weight') {
      for (const key of ['weight', 'start', 'goal'] as const) {
        const r = f[key].trim() ? parseWeight(f[key], p.units) : null;
        if (r && 'error' in r) out[key] = r.error;
      }
      if (plan.status === 'invalid') out.loss = plan.message;
      if (plan.status === 'needs-weight' && !out.weight) out.weight = 'Add your current weight to work out your first milestone.';
    }
    return out;
  };
  const next = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    if (step === LAST) void finish(false); else setStep(step + 1);
  };
  const tall = parseHeight(f, p.units);
  const height = 'cm' in tall ? tall.cm : null;

  const finish = async (reminders: boolean) => {
    setBusy(true);
    await attempt(async () => {
      if (reminders && (await requestPermission()) === 'granted') await actions.updateNotificationPrefs({ enabled: true });
      await actions.completeOnboarding({
        profile: { firstName: f.name.trim(), age: f.age ? Number(f.age) : null, heightCm: height, startingKg: kg(f.start) ?? kg(f.weight), goalKg: kg(f.goal) },
        prefs: { ...p, foodLikes: splitList(f.likes), foodDislikes: splitList(f.dislikes) }, health: h, currentKg: kg(f.weight), firstTargetKg: plan.status === 'ready' ? plan.targetKg : null,
      });
      const today = actions.todayKey();
      await actions.planMeals(today, 7 - daysBetween(weekStart(today), today));
      router.replace('/');
    });
    setBusy(false);
  };

  const begin = async () => {
    // On iPhone the Home Screen app starts empty, so setting up in Safari means doing it twice.
    if (installHelp() === 'iphone' && (await confirm('Add it to your Home Screen first', 'The Home Screen app keeps its own data, so anything you set up here in Safari won’t be there.', 'Show me how', false, 'Set it up here anyway'))) { router.push('/install'); return; }
    setStep(1);
  };
  const restore = () => attempt(async () => { if (await importBackup(store)) { notify('Restored', 'Welcome back. Everything’s in place.'); router.replace('/'); } });

  const titles: Record<(typeof STEPS)[number], [string, string]> = {
    welcome: ['', ''], you: ['First, the basics', 'Only your name is needed. You can fill in the rest any time.'],
    weight: ['Where you are today', 'All optional. It stays on this phone, and you can hide weight completely.'],
    health: ['Your health', 'This keeps suggestions sensible. Skip anything that doesn’t apply.'],
    gym: ['Your workouts', 'Three a week is a great number. Change it whenever life does.'], food: ['Food you like', 'No calories, no macros. Just meals that fit you.'],
    day: ['The shape of your day', 'Close enough is fine. You can change these any time.'], reminders: ['A few gentle nudges', 'One for your workout, one for dinner and one for an evening check-in.'],
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {step > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingRight: GUTTER, paddingLeft: GUTTER - 12 }}>
          <IconButton icon={ChevronLeft} label="Back" onPress={() => setStep(step - 1)} />
          <View accessible accessibilityLabel={`Step ${step} of ${LAST}`} style={{ flex: 1, flexDirection: 'row', gap: 5 }}>
            {STEPS.slice(1, LAST + 1).map((x, i) => <View key={x} style={{ flex: 1, height: 6, borderRadius: 2, backgroundColor: i < step ? c.accent : c.raised }} />)}
          </View>
        </View>
      )}
      <FormScroll key={id} contentStyle={{ padding: GUTTER, gap: space.xl }} footer={
        id === 'welcome' ? <>
          <Button big title="Let’s set it up" onPress={begin} />
          <Button kind="secondary" title="Restore from a backup" onPress={restore} />
          {CLOUD && <Button kind="secondary" title="I already have a FitBritt account" onPress={() => router.push('/sign-in')} />}
          {PREVIEW ? <Button kind="quiet" title="Start with sample data (preview)" onPress={() => { void attempt(async () => { await seedDemo(store, new Date()); router.replace('/'); }); }} />
            : <Button kind="quiet" title="Look around with sample data" onPress={() => { void attempt(() => setDemo(true)); }} />}
        </> : id === 'reminders' ? <>
          <Button title="Turn on reminders" disabled={busy} onPress={() => finish(true)} />
          <Button kind="quiet" title="Not now" disabled={busy} onPress={() => finish(false)} />
        </> : <Button title={step === LAST ? 'Finish' : 'Continue'} disabled={busy} onPress={next} />
      }>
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
              <Segments<Units> options={[{ id: 'imperial', label: 'Pounds and feet' }, { id: 'metric', label: 'Kilos and cm' }]} value={p.units} onChange={changeUnits} />
              <Field label="Age" value={f.age} onChangeText={edit('age')} keyboardType="number-pad" maxLength={3} error={errors.age} />
              {p.units === 'metric' ? <Field label="Height" suffix="cm" value={f.cm} onChangeText={edit('cm')} keyboardType="number-pad" maxLength={3} error={errors.cm} />
                : <View style={{ flexDirection: 'row', gap: space.m }}>
                  <View style={{ flex: 1 }}><Field label="Height, feet" suffix="ft" value={f.feet} onChangeText={edit('feet')} keyboardType="number-pad" maxLength={1} error={errors.feet} /></View>
                  <View style={{ flex: 1 }}><Field label="Height, inches" suffix="in" value={f.inches} onChangeText={edit('inches')} keyboardType="number-pad" maxLength={2} error={errors.inches} /></View>
                </View>}
            </>}
            {id === 'weight' && <>
              <Field label="Current weight" suffix={unit} value={f.weight} onChangeText={edit('weight')} keyboardType="decimal-pad" maxLength={6} error={errors.weight} />
              <Field label="Weight when you started" suffix={unit} value={f.start} onChangeText={edit('start')} keyboardType="decimal-pad" maxLength={6} error={errors.start} hint="Leave this empty if you’re starting today." />
              <Field label="Long-term goal weight" suffix={unit} value={f.goal} onChangeText={edit('goal')} keyboardType="decimal-pad" maxLength={6} error={errors.goal} hint="What you’d like to weigh in the end." />
              <LossPicker units={p.units} unit={unit} choice={loss} custom={f.loss} plan={plan} error={errors.loss} onChoice={(x) => { setLoss(x); setErrors({}); }} onCustom={edit('loss')} />
            </>}
            {id === 'health' && <>
              <HealthQuestions h={h} set={(x) => setH((old) => ({ ...old, ...x }))} />
              <Field label="Limits from your clinician (optional)" value={h.clinicianNotes} onChangeText={(clinicianNotes) => setH({ ...h, clinicianNotes })} multiline placeholder="For example: nothing overhead, stop if lightheaded" />
              {hasHealthFlag(h) && !isCleared(h) && <Txt v="small" color="warmText">Workout suggestions will stay off for now. You can still log gym visits, and change this later.</Txt>}
            </>}
            {id === 'gym' && <>
              <WeeklyGoal value={p.weeklyTarget} onChange={(weeklyTarget) => pref({ weeklyTarget })} />
              <Txt v="strong">Which days usually work?</Txt>
              <MultiChoices options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ id: d, label: WEEKDAYS[d].slice(0, 3) }))} value={p.workoutDays} onChange={(workoutDays) => pref({ workoutDays })} />
              <TimeRow label="Usual time" value={p.workoutTime} onChange={(workoutTime) => pref({ workoutTime })} />
              <Field label="Gym name (optional)" value={p.gymName} onChangeText={(gymName) => pref({ gymName })} />
              <View style={{ gap: space.m }}><Txt v="strong">Which machines does it have?</Txt><Txt v="small" color="muted">Leave this empty if you’re not sure. Everything stays available.</Txt>
                <MultiChoices options={EQUIPMENT.map((e) => ({ id: e, label: e.replace(/ machine$/, '') }))} value={p.equipment} onChange={(equipment) => pref({ equipment })} /></View>
            </>}
            {id === 'food' && <>
              <Field label="Foods you love" value={f.likes} onChangeText={edit('likes')} placeholder="Chicken, tacos, avocado" hint="Separate with commas" />
              <Field label="Foods you don’t like" value={f.dislikes} onChangeText={edit('dislikes')} placeholder="Mushrooms, tuna" hint="Separate with commas" />
              <DietQuestions h={h} set={(x) => setH((old) => ({ ...old, ...x }))} />
            </>}
            {id === 'day' && <View>
              {([['wakeTime', 'Wake up'], ['breakfastTime', 'Breakfast'], ['lunchTime', 'Lunch'], ['dinnerTime', 'Dinner'], ['sweetTime', 'Something sweet'], ['eveningTime', 'Evening check-in'], ['bedTime', 'Bedtime']] as const).map(([key, label]) => (
                <TimeRow key={key} label={label} value={p[key]} onChange={(v) => pref({ [key]: v })} />
              ))}
            </View>}
            {id === 'reminders' && <Txt>Anything you’ve already done is skipped. On your lock screen they say only “You have a reminder” until you change that.</Txt>}
          </Rise>
        )}
      </FormScroll>
    </View>
  );
}
