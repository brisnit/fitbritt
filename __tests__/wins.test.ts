import { REFLECTIONS, reflectionFor } from '../src/domain/wins';
import { setup } from './helpers/db';

test('wins complete matching goals once and can recur on another day', async () => {
  const a = await setup('2026-01-05T09:00:00');
  await a.actions.addMilestone('Walk farther', null);
  const log = () => a.actions.recordWin(' Walk farther ', '2026-01-04');
  await Promise.all([log(), log()]);
  const wins = () => a.s.milestones.filter(m => m.title === 'Walk farther');
  expect(wins()).toHaveLength(1);
  expect(wins()[0].achievedOn).toBe('2026-01-04');
  await a.actions.recordWin('Walk farther', '2026-01-05');
  expect(wins()).toHaveLength(2);
  await expect(a.actions.recordWin('Later', '2026-01-06')).rejects.toThrow();
  await expect(a.actions.recordWin(' ', '2026-01-05')).rejects.toThrow();
});

test('a weekly reflection rotates each week and wins never need a weigh-in', async () => {
  const weeks = ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26', '2026-02-02'].map(reflectionFor);
  expect(new Set(weeks).size).toBe(REFLECTIONS.length);
  expect(reflectionFor('2026-01-05')).toBe(reflectionFor('2026-01-05'));
  const a = await setup('2026-01-05T09:00:00');
  await a.actions.updatePrefs({ hideWeight: true });
  await a.actions.recordWin('Got out of my chair without using my hands', '2025-12-20');
  expect(a.s.weights).toHaveLength(0);
  expect(a.s.milestones.find((m) => m.title.startsWith('Got out'))).toMatchObject({ kind: 'personal', achievedOn: '2025-12-20' });
});
