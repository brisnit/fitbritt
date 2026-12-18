import type { Demands } from '../domain/types';

/** knee, hip, back, balance, cardio, technique, then anything unusual. See Demands for the scale. */
export const D = (knee: number, hip: number, back: number, balance: number, cardio: number, technique: number, extra: Partial<Demands> = {}): Demands => ({
  knee, hip, back, balance, cardio, technique, floor: false, kneeling: false, jumping: false, impact: 'none', ballistic: false, loadedSquat: false, ...extra,
} as Demands);

export const BREATHE = 'Breathe out as you push or pull, in as you return. Never hold your breath.';
/** Free weights have no label to check, so the advice is about the weight in your hand. */
export const FREE = 'Use a weight you’ve already handled with good control. FitBritt never picks one for you.';
export const STOP = 'Stop if you feel pain, chest discomfort, dizziness or unusual shortness of breath.';
