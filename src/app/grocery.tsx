import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Choices, Empty, Field, IconButton, LinkText, Page, Press, Section as Block, ToggleRow, Txt } from '../components/ui';
import { ingredient } from '../content/ingredients';
import { weekStart } from '../domain/dates';
import { formatQty, groceryText, SECTIONS } from '../domain/food';
import type { GroceryItem, Section } from '../domain/types';
import { shareText } from '../services/files';
import { notify, useApp } from '../state/app';
import { space, useTheme } from '../theme';

export default function Grocery() {
  const params = useLocalSearchParams<{ week?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const week = params.week ?? weekStart(actions.todayKey());
  const list = s.groceryLists.find((g) => g.weekStart === week);
  const items = s.groceryItems.filter((i) => i.listId === list?.id && !i.removed);
  const [open, setOpen] = useState<string | null>(null);
  const [budget, setBudget] = useState(false);
  const [name, setName] = useState('');
  const [section, setSection] = useState<Section>('Pantry');
  const shopping = items.filter((i) => !i.have);
  const have = items.filter((i) => i.have);
  const left = shopping.filter((i) => !i.checked).length;
  const set = (i: GroceryItem, p: Partial<GroceryItem>) => attempt(() => actions.updateGroceryItem(i, p));
  const add = () => attempt(async () => { await actions.addGroceryItem(week, name, section); setName(''); });
  return (
    <Page title="Groceries" subtitle={list ? (left ? `${left} to get` : 'All done. Nice.') : undefined}
      right={items.length > 0 && <IconButton icon={Share2} label="Share list" onPress={() => attempt(async () => { await shareText(groceryText(items)); if (Platform.OS === 'web') notify('Copied your list'); })} />}
      footer={<Button kind="secondary" title={list ? 'Update from my meals' : 'Build it from my meals'} onPress={() => attempt(async () => {
        if (!s.plans.some((p) => p.date >= week)) { router.push('/plan-week'); return; }
        await actions.buildGroceries(week);
      })} />}>
      {!items.length && <Empty title="No list yet" body="Plan a few meals and the list writes itself." />}
      {shopping.some((i) => i.ingredientId && ingredient(i.ingredientId)?.budget) && <View style={{ marginTop: space.m }}><ToggleRow title="Show ways to spend less" value={budget} onChange={setBudget} last /></View>}
      {SECTIONS.map((x) => {
        const rows = shopping.filter((i) => i.section === x);
        return rows.length > 0 && <Block key={x} title={x} gap={0}>{rows.map((i) => <Item key={i.id} item={i} open={open === i.id} budget={budget} toggle={() => setOpen(open === i.id ? null : i.id)} set={set} />)}</Block>;
      })}
      <Block title="Add something">
        <Field label="Item" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" placeholder="Coffee" />
        {!!name.trim() && <><Choices options={SECTIONS.map((x) => ({ id: x, label: x }))} value={section} onChange={setSection} /><Button kind="secondary" title="Add to list" onPress={add} /></>}
      </Block>
      {have.length > 0 && <Block title="Already have" gap={0}>{have.map((i) => <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center' }}><Txt color="muted" style={{ flex: 1 }}>{i.name}</Txt><LinkText title="I need it" onPress={() => set(i, { have: false })} /></View>)}</Block>}
    </Page>
  );
}

function Item({ item, open, budget, toggle, set }: { item: GroceryItem; open: boolean; budget: boolean; toggle: () => void; set: (i: GroceryItem, p: Partial<GroceryItem>) => void }) {
  const { c } = useTheme();
  const swap = budget && item.ingredientId ? ingredient(item.ingredientId)?.budget : undefined;
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Press role="checkbox" feel="medium" selected={item.checked} label={`${item.name}, ${formatQty(item.qty, item.unit)}`} onPress={() => set(item, { checked: !item.checked })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60 }}>
          <View style={{ width: 28, height: 28, borderRadius: 7, borderWidth: item.checked ? 0 : 2, borderColor: c.muted, backgroundColor: item.checked ? c.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{item.checked && <Check size={18} strokeWidth={3} color={c.onAccent} />}</View>
          <View style={{ flex: 1 }}><Txt v="strong" color={item.checked ? 'muted' : 'text'} style={item.checked && { textDecorationLine: 'line-through' }}>{item.name}</Txt>{!!swap && <Txt v="small" color="accentText">Or: {swap}</Txt>}</View>
          <Txt color="muted">{formatQty(item.qty, item.unit)}</Txt>
        </Press>
        <LinkText title="  More" onPress={toggle} />
      </View>
      {open && <View style={{ flexDirection: 'row', gap: space.s, paddingBottom: space.m }}><Button style={{ flex: 1 }} kind="secondary" title="Already have it" onPress={() => set(item, { have: true })} /><Button style={{ flex: 1 }} kind="secondary" title="Remove" onPress={() => set(item, { removed: true })} /></View>}
    </View>
  );
}
