import { use, useEffect, useRef } from 'react';
import { View, type ViewInstance } from 'react-native';
import { LOSS_PRESETS, type LossChoice, type LossPlan } from '../domain/milestones';
import type { Units } from '../domain/types';
import { formatNumber } from '../domain/units';
import { space } from '../theme';
import { FormContext } from './formScroll';
import { Chip, Field, Panel, Txt, Wrap } from './ui';

/** "How much first?" It asks for an amount and shows the weight that leads to, so the two can't be confused. */
export function LossPicker({ units, unit, choice, custom, plan, error, onChoice, onCustom }: {
  units: Units; unit: string; choice: LossChoice; custom: string; plan: LossPlan; error?: string | null; onChoice: (c: LossChoice) => void; onCustom: (t: string) => void;
}) {
  const options = [...LOSS_PRESETS[units].map((n) => ({ id: n as number | 'custom', label: `${n} ${unit}` })), { id: 'custom' as const, label: 'Custom' }];
  // While a custom amount is still empty, wait before pointing anything out.
  const message = error ?? (plan.status === 'invalid' && !(choice === 'custom' && !custom.trim()) ? plan.message : null);
  const box = useRef<ViewInstance>(null);
  const end = useRef<ViewInstance>(null);
  const form = use(FormContext);
  useEffect(() => { if (error) form?.showError(box.current); }, [error, form]);
  // Bring the answer into view on each choice. It sits below the options, often past the fold.
  const showAnswer = () => { setTimeout(() => form?.reveal(end.current), 60); };
  return (
    <View ref={box} style={{ gap: space.m }}>
      <Txt v="strong">How much would you like to lose first?</Txt>
      <Wrap>{options.map((o) => (
        <View key={o.id} style={{ flexBasis: '30%', flexGrow: 1 }}><Chip label={o.label} selected={o.id === choice} onPress={() => { onChoice(o.id === choice ? null : o.id); showAnswer(); }} /></View>
      ))}</Wrap>
      {choice === 'custom' && <Field label="Amount to lose" suffix={unit} value={custom} onChangeText={(t) => { onCustom(t); showAnswer(); }} keyboardType="decimal-pad" maxLength={5} error={message} />}
      {choice !== 'custom' && !!message && <Txt v="small" color="warmText" accessibilityLiveRegion="polite">{message}</Txt>}
      {plan.status === 'needs-weight' && !error && <Txt v="small" color="muted">Add your current weight, and your target shows up here.</Txt>}
      {plan.status === 'ready' && (
        <Panel>
          <Txt v="heading" accessibilityLiveRegion="polite">Your first milestone is {`${formatNumber(plan.target)}\u00a0${unit}.`}</Txt>
          <Txt color="muted">That’s {formatNumber(plan.amount)} {plan.amount === 1 && unit === 'lbs' ? 'lb' : unit} {plan.towardGoal ? 'closer to your goal' : 'less than today'}.</Txt>
        </Panel>
      )}
      <View ref={end} collapsable={false} />
    </View>
  );
}
