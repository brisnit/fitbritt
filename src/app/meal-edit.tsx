import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { MealArt } from '../components/mealRow';
import { Button, Chip, Field, MultiChoices, Page, Section, Stepper, Txt, Wrap } from '../components/ui';
import { INGREDIENTS } from '../content/ingredients';
import type { Meal, MealSlot, PortionKind } from '../domain/types';
import { pickPhoto } from '../services/photos';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';

const KINDS: { id: PortionKind; label: string; portion: string }[] = [
  { id: 'veg', label: 'Vegetables', portion: 'A big handful of vegetables' }, { id: 'protein', label: 'Protein', portion: 'A palm or two of protein' }, { id: 'starch', label: 'Starch', portion: 'A fist of starch' },
  { id: 'fat', label: 'Healthy fat', portion: 'A thumb of healthy fat' }, { id: 'fruit', label: 'Fruit', portion: 'A handful of fruit' }, { id: 'treat', label: 'Treat', portion: 'A treat you enjoy' },
];
const SLOTS: { id: MealSlot; label: string }[] = [{ id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'dinner', label: 'Dinner' }, { id: 'snack', label: 'Snack' }, { id: 'sweet', label: 'Dessert' }];
const FOODS = Object.entries(INGREDIENTS).filter(([id]) => !id.startsWith('out_'));

export default function MealEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const old = id ? sel.mealById(s)(id) : undefined;
  const [name, setName] = useState(old?.name ?? '');
  const [slots, setSlots] = useState<MealSlot[]>(old?.slots ?? ['dinner']);
  const [kinds, setKinds] = useState<PortionKind[]>(old?.portions.map((p) => p.kind) ?? ['veg', 'protein', 'starch']);
  const [minutes, setMinutes] = useState(old?.minutes ?? 15);
  const [foods, setFoods] = useState<string[]>(old?.ingredients.map((x) => x.id) ?? []);
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState(old?.steps.join('\n') ?? '');
  const [photo, setPhoto] = useState(old?.photo ?? null);
  const [error, setError] = useState<string | null>(null);
  const portions = (kinds.length ? kinds : (['protein'] as PortionKind[])).map((k) => old?.portions.find((p) => p.kind === k) ?? { kind: k, label: KINDS.find((x) => x.id === k)!.portion });
  const meal: Omit<Meal, 'id'> = {
    name, slots: slots.length ? slots : ['dinner'], minutes, portions, photo, steps: notes.split('\n').map((x) => x.trim()).filter(Boolean), swaps: old?.swaps ?? [],
    moods: slots.includes('sweet') ? ['sweet'] : ['savory', kinds.includes('starch') ? 'filling' : 'light'], places: ['home', 'work'], tags: minutes <= 15 ? ['quick'] : [],
    ingredients: foods.map((x) => old?.ingredients.find((o) => o.id === x) ?? { id: x, qty: 1, unit: '' }),
  };
  const save = async () => {
    if (!name.trim()) { setError('Give your meal a name.'); return; }
    if (await attempt(() => actions.saveCustomMeal({ ...meal, id }))) router.back();
  };
  const q = search.trim().toLowerCase();
  return (
    <Page title={old ? 'Edit meal' : 'Add your own meal'} footer={<Button title="Save meal" onPress={save} />}>
      <Section><Field label="Name" value={name} onChangeText={(v) => { setName(v); setError(null); }} error={error} placeholder="Sunday chicken and rice" /></Section>
      <Section title="When do you have it?"><MultiChoices options={SLOTS} value={slots} onChange={setSlots} /></Section>
      <Section title="What’s on the plate?">
        <MultiChoices options={KINDS} value={kinds} onChange={setKinds} />
        <View style={{ alignItems: 'center' }}><MealArt meal={{ ...meal, id: 'preview' }} size={180} /></View>
        <Button kind="secondary" title={photo ? 'Change photo' : 'Use my own photo'} onPress={() => attempt(async () => { const next = await pickPhoto('library'); if (next) setPhoto(next); })} />
      </Section>
      <Section><Stepper label="Minutes to make" value={String(minutes)} onMinus={() => setMinutes(Math.max(0, minutes - 5))} onPlus={() => setMinutes(Math.min(180, minutes + 5))} /></Section>
      <Section title="Ingredients (optional)">
        <Txt v="small" color="muted">These go on your grocery list and are checked against your allergies.</Txt>
        <Wrap>{foods.map((f) => <Chip multi key={f} selected label={INGREDIENTS[f as keyof typeof INGREDIENTS]?.name ?? f} onPress={() => setFoods(foods.filter((x) => x !== f))} />)}</Wrap>
        <Field label="Find an ingredient" value={search} onChangeText={setSearch} autoCorrect={false} />
        {!!q && <Wrap>{FOODS.filter(([k, v]) => !foods.includes(k) && v.name.toLowerCase().includes(q)).slice(0, 8).map(([k, v]) => <Chip key={k} label={v.name} onPress={() => { setFoods([...foods, k]); setSearch(''); }} />)}</Wrap>}
      </Section>
      <Section><Field label="How you make it (optional)" value={notes} onChangeText={setNotes} multiline hint="One step per line" /></Section>
    </Page>
  );
}
