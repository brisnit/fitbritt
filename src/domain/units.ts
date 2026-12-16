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

export function parseHeight(f: { feet: string; inches: string; cm: string }, u: Units): { cm: number | null } | { field: 'feet' | 'inches' | 'cm'; error: string } {
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : NaN);
  if (u === 'metric') {
    if (!f.cm.trim()) return { cm: null };
    const cm = whole(f.cm);
    return cm >= 100 && cm <= 250 ? { cm } : { field: 'cm', error: 'Enter a height between 100 and 250 cm.' };
  }
  if (!f.feet.trim() && !f.inches.trim()) return { cm: null };
  const feet = whole(f.feet), inches = f.inches.trim() ? whole(f.inches) : 0;
  if (!(feet >= 3 && feet <= 8)) return { field: 'feet', error: 'Enter 3 to 8 feet.' };
  if (!(inches <= 11)) return { field: 'inches', error: 'Enter 0 to 11 inches.' };
  return { cm: (feet * 12 + inches) * CM_PER_IN };
}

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
  if (!text.trim() || !Number.isFinite(value)) return { error: `Enter a number, like ${u === 'metric' ? '187.5' : '412.6'}.` };
  const kg = fromDisplayWeight(value, u);
  if (kg < MIN_KG || kg > MAX_KG) return { error: `Enter a body weight between ${u === 'metric' ? '27 and 454 kg' : '60 and 1,000 lb'}.` };
  return { kg };
}
