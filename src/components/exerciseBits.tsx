import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { demandsOf, levelOf } from '../domain/library';
import type { Demand, Exercise, ExerciseStatus, LoadUnit } from '../domain/types';
import { radius, space, useTheme } from '../theme';
import { Press, Txt } from './ui';

/** A small all-caps label, the section heads on the exercise screens. */
export const Label = ({ children }: { children: string }) => (
  <Txt v="caption" color="muted" accessibilityRole="header" style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>{children}</Txt>
);

export function Block({ label, children }: { label: string; children: ReactNode }) {
  return <View style={{ gap: space.s, marginTop: space.xl }}><Label>{label}</Label>{children}</View>;
}

export function Bullets({ items }: { items: string[] }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.s }}>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.m, alignItems: 'flex-start' }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.accentText, marginTop: 10 }} />
          <Txt style={{ flex: 1 }}>{x}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Main muscles bright, helpers quieter, separated by dots. */
export function Muscles({ ex }: { ex: Exercise }) {
  const cap = (m: string) => m[0].toUpperCase() + m.slice(1);
  return (
    <View accessible accessibilityLabel={`Works mainly ${ex.primary.join(', ')}${ex.secondary.length ? `. Also ${ex.secondary.join(', ')}` : ''}`} style={{ gap: 2 }}>
      <Txt v="heading" color="accentText">{ex.primary.map(cap).join(' • ')}</Txt>
      {ex.secondary.length > 0 && <Txt color="muted">Also {ex.secondary.join(', ')}</Txt>}
    </View>
  );
}

export function Accordion({ title, children, initial = false }: { title: string; children: ReactNode; initial?: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(initial);
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ marginTop: space.xl, borderRadius: radius.l, backgroundColor: c.surface }}>
      <Press onPress={() => setOpen(!open)} label={title} selected={open} hint={open ? 'Collapses' : 'Expands'} style={{ minHeight: 60, paddingHorizontal: space.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt v="strong">{title}</Txt><Icon size={22} color={c.muted} />
      </Press>
      {open && <View style={{ paddingHorizontal: space.l, paddingBottom: space.l, gap: space.s }}>{children}</View>}
    </View>
  );
}

const KNEE = ['Straight', 'Slight bend', 'To about a right angle', 'Deep bend'];
const AMOUNT = ['None', 'Low', 'Moderate', 'High'];
const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
/** What the exercise asks of the body, so suitability is something you can see rather than guess. */
export function Demands({ ex }: { ex: Exercise }) {
  const { c } = useTheme();
  const d = demandsOf(ex);
  const rows: [string, string][] = [
    ['Experience', LEVEL[levelOf(ex)]], ['Knee bend', KNEE[d.knee]], ['Hip mobility', AMOUNT[d.hip]], ['Lower-back demand', AMOUNT[d.back]],
    ['Balance', ex.supported && d.balance <= 1 ? 'Supported' : AMOUNT[d.balance]], ['Heart and breathing', AMOUNT[d.cardio]], ['Technique', AMOUNT[d.technique]],
    ['Getting on the floor', d.floor ? 'Yes' : 'No'], ['Kneeling', d.kneeling ? 'Yes' : 'No'], ['Impact', d.impact === 'none' ? 'None' : d.impact === 'low' ? 'Low' : 'High'],
    ['Fast, swinging (ballistic)', d.ballistic ? 'Yes' : 'No'], ['Position', ex.seated ? 'Seated' : d.floor ? 'On the floor' : 'Standing'],
  ];
  return (
    <View>
      {rows.map(([k, v], i) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.m, paddingVertical: space.s, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
          <Txt v="small" color="muted">{k}</Txt><Txt v="small" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Txt>
        </View>
      ))}
    </View>
  );
}
export const demandWord = (n: Demand) => AMOUNT[n];

export const STATUSES: { id: ExerciseStatus; label: string }[] = [
  { id: 'learning', label: 'Learning' }, { id: 'approved', label: 'Approved for me' }, { id: 'practicing', label: 'Currently practicing' },
  { id: 'paused', label: 'Paused' }, { id: 'not-now', label: 'Not suitable right now' },
];
export const statusLabel = (s: ExerciseStatus | null) => STATUSES.find((x) => x.id === s)?.label ?? null;

/** "2 × 16 kg, 32 kg total" for two free weights, or "16 kg" for one. Each weight is always logged on its own. */
export function loadText(load: number | null, unit: LoadUnit, count: number | null | undefined) {
  if (load === null) return 'No weight yet';
  return count === 2 ? `2 × ${load} ${unit}, ${Math.round(load * 2 * 100) / 100} ${unit} total` : `${load} ${unit}`;
}
export const measureWord = (m: 'reps' | 'seconds' | 'minutes' | undefined, n: number) => (m === 'seconds' ? `${n} sec` : m === 'minutes' ? `${n} min` : `${n} ${n === 1 ? 'rep' : 'reps'}`);
