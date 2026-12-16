import { useLocalSearchParams, useRouter } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { Button, IconButton, Page, Stepper, Txt } from '../components/ui';
import { addDays, relativeDay } from '../domain/dates';
import { formatNumber, fromDisplayWeight, parseWeight, toDisplayWeight, weightUnit } from '../domain/units';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, type, useTheme } from '../theme';

export default function LogWeight() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { c } = useTheme();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const { units } = sel.prefs(s);
  const editing = s.weights.find((w) => w.id === id);
  const start = editing ?? sel.weight(s, today).current;
  const [text, setText] = useState(start ? formatNumber(toDisplayWeight(start.kg, units)) : '');
  const [date, setDate] = useState(editing?.date ?? today);
  const [error, setError] = useState<string | null>(null);
  const nudge = (d: number) => { const v = Number(text); if (Number.isFinite(v) && text) setText(formatNumber(Math.round((v + d) * 10) / 10)); };
  const save = async () => {
    const r = parseWeight(text, units);
    if ('error' in r) { setError(r.error); return; }
    const unchanged = editing && text === formatNumber(toDisplayWeight(editing.kg, units));
    if (await attempt(() => actions.saveWeight({ id: editing?.id, date, kg: unchanged ? editing.kg : fromDisplayWeight(Number(text.replace(',', '.')), units) }))) router.back();
  };
  return (
    <Page modal title={editing ? 'Edit weigh-in' : 'Log your weight'} subtitle="One data point. The trend is what matters." footer={
      <>
        <Button title="Save" onPress={save} />
        {editing && <Button kind="quiet" title="Delete this weigh-in" onPress={async () => { if (await confirm('Delete this weigh-in?', 'It will be removed from your history.', 'Delete', true) && await attempt(() => actions.deleteWeight(editing.id))) router.back(); }} />}
      </>
    }>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xxl }}>
        <IconButton icon={Minus} filled label="Lower by 0.2" onPress={() => nudge(-0.2)} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <TextInput accessibilityLabel={`Weight in ${weightUnit(units)}`} value={text} onChangeText={(v) => { setText(v); setError(null); }} keyboardType="decimal-pad" autoFocus selectTextOnFocus maxLength={6} maxFontSizeMultiplier={1.15}
            placeholder="0" placeholderTextColor={c.muted} selectionColor={c.accentText} onSubmitEditing={save}
            style={[{ fontFamily: type.giant.fontFamily, fontSize: 96, color: c.text, textAlign: 'center', width: '100%', padding: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />
          <Txt v="heading" color="muted">{weightUnit(units)}</Txt>
        </View>
        <IconButton icon={Plus} filled label="Raise by 0.2" onPress={() => nudge(0.2)} />
      </View>
      {error && <Txt center color="warmText" accessibilityLiveRegion="polite" style={{ marginTop: space.m }}>{error}</Txt>}
      <View style={{ marginTop: space.xl }}>
        <Stepper label="Date" value={relativeDay(date, today)} onMinus={() => setDate(addDays(date, -1))} onPlus={() => date < today && setDate(addDays(date, 1))} />
      </View>
    </Page>
  );
}
