import type { Units } from './types';

/** Body weight is stored in kilograms, lengths in centimetres. Machine loads keep the machine's own unit. */
export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;

export const lbToKg = (lb: number) => lb / LB_PER_KG;
export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const round1 = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;

export const weightUnit = (u: Units) => (u === 'metric' ? 'kg' : 'lb');
export const toDisplayWeight = (kg: number, u: Units) => round1(u === 'metric' ? kg : kgToLb(kg));
export const fromDisplayWeight = (v: number, u: Units) => (u === 'metric' ? v : lbToKg(v));

export const toDisplayLength = (cm: number, u: Units) => round1(u === 'metric' ? cm : cm / CM_PER_IN);
export const fromDisplayLength = (v: number, u: Units) => (u === 'metric' ? v : v * CM_PER_IN);

export const formatNumber = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
export const formatWeight = (kg: number, u: Units) => `${formatNumber(toDisplayWeight(kg, u))} ${weightUnit(u)}`;

export function formatHeight(cm: number, u: Units): string {
  if (u === 'metric') return `${Math.round(cm)} cm`;
  const total = Math.round(cm / CM_PER_IN);
  return `${Math.floor(total / 12)}′ ${total % 12}″`;
}

/** Range accepted as a body weight. Wide on purpose: 60 to 1000 lb. */
export const MIN_KG = 27;
export const MAX_KG = 454;

export function parseWeight(text: string, u: Units): { kg: number } | { error: string } {
  const value = Number(text.replace(',', '.').trim());
  if (!text.trim() || !Number.isFinite(value)) return { error: 'Enter a number, like 412.6' };
  const kg = fromDisplayWeight(value, u);
  if (kg < MIN_KG || kg > MAX_KG) return { error: `That doesn’t look like a weight in ${weightUnit(u)}. Check the number.` };
  return { kg };
}
