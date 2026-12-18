import { useState } from 'react';
import { View } from 'react-native';
import { shiftMonth } from '../domain/dates';
import { monthReflection } from '../domain/movement';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';
import { Section, Segments, Txt } from './ui';

const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/**
 * A month in everyday capability, from what was actually logged: completed movements, wins and how movements
 * felt. It never infers an improvement, and it never mentions weight.
 */
export function MonthlyReflection() {
  const { s, actions } = useApp();
  const thisMonth = actions.todayKey().slice(0, 7);
  const [which, setWhich] = useState<'this' | 'last'>('this');
  const month = which === 'this' ? thisMonth : shiftMonth(thisMonth, -1);
  const r = monthReflection(month, { results: s.results, byId: (id) => sel.exerciseById(s, id), wins: s.milestones, checks: s.movementChecks });
  return (
    <Section title="Monthly reflection">
      <Segments options={[{ id: 'this', label: 'This month' }, { id: 'last', label: 'Last month' }]} value={which} onChange={setWhich} />
      <Txt v="strong">{monthName(month)}</Txt>
      {r.empty ? <Txt color="muted">Nothing logged for {which === 'this' ? 'this month yet' : 'that month'}. Completed exercises, wins and how movements feel will show up here, just as you logged them.</Txt>
        : <View style={{ gap: space.s }}>{r.lines.map((l) => <Txt key={l}>{l}</Txt>)}</View>}
      <Txt v="caption" color="muted">Only what you logged. FitBritt doesn’t guess at progress, and weight isn’t part of it.</Txt>
    </Section>
  );
}
