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
