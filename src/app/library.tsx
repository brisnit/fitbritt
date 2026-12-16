import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { MealRow } from '../components/mealRow';
import { Button, Choices, Empty, Field, Page } from '../components/ui';
import { restrictionFor } from '../domain/food';
import type { Meal, MealSlot } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

type Filter = 'all' | MealSlot | 'quick' | 'no-cook' | 'restaurant' | 'budget' | 'convenience' | 'saved' | 'mine';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'saved', label: 'Favorites' }, { id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'dinner', label: 'Dinner' }, { id: 'snack', label: 'Snacks' },
  { id: 'sweet', label: 'Desserts' }, { id: 'quick', label: 'Quick' }, { id: 'no-cook', label: 'No cook' }, { id: 'restaurant', label: 'Eating out' }, { id: 'budget', label: 'Budget' }, { id: 'convenience', label: 'Grab and go' }, { id: 'mine', label: 'Mine' },
];
export default function Library() {
  const params = useLocalSearchParams<{ slot?: MealSlot; date?: string }>();
  const { s } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>(params.slot ?? 'all');
  const [search, setSearch] = useState('');
  const rules = sel.foodRules(s);
  const q = search.trim().toLowerCase();
  const match = (m: Meal) => (filter === 'all' || (filter === 'saved' ? s.favorites.some((f) => f.mealId === m.id) : filter === 'mine' ? m.custom : m.slots.includes(filter as MealSlot) || m.tags.includes(filter as 'quick')));
  const meals = sel.allMeals(s).filter((m) => match(m) && (!q || m.name.toLowerCase().includes(q)) && !restrictionFor(m, rules));
  return (
    <Page scroll={false} title={params.date ? 'Pick a meal' : 'All meals'} footer={<Button kind="secondary" title="Add my own meal" onPress={() => router.push('/meal-edit')} />}>
      <FlatList data={meals} keyExtractor={(m) => m.id} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} initialNumToRender={10}
        ListHeaderComponent={<View style={{ gap: space.l, paddingVertical: space.l }}><Field label="Search" value={search} onChangeText={setSearch} placeholder="Tacos, eggs, chili" autoCorrect={false} /><Choices options={FILTERS} value={filter} onChange={setFilter} /></View>}
        ListEmptyComponent={<Empty title="Nothing here" body="Try another filter, or add a meal you already love." />}
        renderItem={({ item }) => <MealRow meal={item} onPress={() => router.push(`/meal/${item.id}${params.date ? `?date=${params.date}&slot=${params.slot}` : ''}`)} />} />
    </Page>
  );
}
