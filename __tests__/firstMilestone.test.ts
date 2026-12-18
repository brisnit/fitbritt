import { createBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { LOSS_PRESETS, milestoneTitle, nextWeightGoal, planLoss } from '../src/domain/milestones';
import { CM_PER_IN, lbToKg, parseHeight, parseWeight, toDisplayWeight } from '../src/domain/units';
import * as sel from '../src/state/selectors';
import { setup } from './helpers/db';

const lbs = (choice: Parameters<typeof planLoss>[0], custom = '', current: number | null = 420, goal: number | null = 250) =>
  planLoss(choice, custom, current === null ? null : lbToKg(current), goal === null ? null : lbToKg(goal), 'imperial', 'lbs');
const onboard = async (currentLb: number, startLb: number | null, targetLb: number | null) => {
  const a = await setup('2026-01-05T09:00:00');
  await a.actions.completeOnboarding({
    profile: { firstName: 'Sam', startingKg: startLb === null ? lbToKg(currentLb) : lbToKg(startLb), goalKg: lbToKg(250) }, prefs: {}, health: {},
    currentKg: lbToKg(currentLb), firstTargetKg: targetLb === null ? null : lbToKg(targetLb),
  });
  return a;
};

describe('how much to lose first', () => {
  it('takes 20 lbs off 420 lbs to reach 400 lbs', () => {
    expect(lbs(20)).toMatchObject({ status: 'ready', amount: 20, target: 400, towardGoal: true });
    for (const n of LOSS_PRESETS.imperial) expect(lbs(n)).toMatchObject({ status: 'ready', target: 420 - n });
  });
  it('works in kilograms', () => {
    for (const n of LOSS_PRESETS.metric) expect(planLoss(n, '', 190.5, 120, 'metric', 'kg')).toMatchObject({ status: 'ready', target: 190.5 - n, targetKg: 190.5 - n });
  });
  it('accepts custom amounts, including small ones and decimal commas', () => {
    expect(lbs('custom', '3')).toMatchObject({ target: 417 });
    expect(lbs('custom', '12,5', 432.4)).toMatchObject({ target: 419.9 });
  });
  it('has its own rules, separate from body weights', () => {
    expect(parseWeight('20', 'imperial')).toHaveProperty('error');
    for (const bad of ['', ' ', '0', '-5', 'abc']) expect(lbs('custom', bad)).toMatchObject({ status: 'invalid', message: expect.stringContaining('how much you’d like to lose') });
    expect(lbs('custom', '400')).toMatchObject({ status: 'invalid', message: expect.stringContaining('not the weight') });
    expect(lbs(25, '', 260)).toMatchObject({ status: 'invalid', message: expect.stringContaining('Choose 10 lbs or less') });
    expect(lbs(20, '', 270)).toMatchObject({ status: 'ready', target: 250 });
  });
  it('is optional, and asks for a current weight when it needs one', () => {
    expect(lbs(null)).toEqual({ status: 'none' });
    expect(lbs(20, '', null)).toEqual({ status: 'needs-weight' });
    expect(lbs(20, '', 420, null)).toMatchObject({ status: 'ready', target: 400 });
  });
});

describe('the saved milestone', () => {
  it('stays in focus until it’s reached, then hands over to the next one', async () => {
    const a = await onboard(420, null, 400);
    expect(toDisplayWeight(sel.nextGoal(a.s, '2026-01-05')!.targetKg, 'imperial')).toBe(400);
    await a.actions.saveWeight({ kg: lbToKg(400) });
    const first = a.s.milestones.find((m) => m.id === 'first-target')!;
    expect(first.achievedOn).toBe('2026-01-05');
    expect(milestoneTitle(first, 'imperial')).toBe('Reach 400 lb');
    expect(sel.nextGoal(a.s, '2026-01-05')?.milestone.id).toBe('loss-25');
  });
  it('isn’t reached early when today is above the starting weight', async () => {
    const a = await onboard(420, 390, 400);
    expect(a.s.milestones.find((m) => m.id === 'first-target')?.achievedOn).toBeNull();
  });
  it('leaves older milestones and backups working', async () => {
    const a = await onboard(420, null, null);
    // What earlier versions saved: a weight to reach, with a generated id.
    const old = { id: 'm_old', kind: 'weight-target' as const, title: '', targetKg: lbToKg(418), achievedOn: null, celebrated: false, userDefined: true, movement: null };
    await a.store.write((r) => r.milestones.put(old));
    expect(nextWeightGoal(a.s.milestones, lbToKg(420), lbToKg(420))?.milestone.id).toBe('m_old');
    const file = createBackup(a.s);
    const b = await setup('2026-01-05T09:00:00');
    await restoreBackup(b.store, parseBackup(JSON.stringify(file)));
    expect(b.s.milestones.find((m) => m.id === 'm_old')).toEqual(old);
    await b.actions.saveWeight({ kg: lbToKg(418) });
    expect(b.s.milestones.find((m) => m.id === 'm_old')?.achievedOn).toBe('2026-01-05');
  });
});

it('checks height in either unit', () => {
  const h = (feet: string, inches: string, cm = '') => parseHeight({ feet, inches, cm }, 'imperial');
  expect(h('6', '1')).toEqual({ cm: 73 * CM_PER_IN });
  expect(h('6', '')).toEqual({ cm: 72 * CM_PER_IN });
  expect(h('', '')).toEqual({ cm: null });
  expect(h('6', '12')).toMatchObject({ field: 'inches' });
  expect(h('', '5')).toMatchObject({ field: 'feet' });
  expect(parseHeight({ feet: '', inches: '', cm: '18' }, 'metric')).toMatchObject({ field: 'cm' });
  expect(parseHeight({ feet: '', inches: '', cm: '185' }, 'metric')).toEqual({ cm: 185 });
});
