import { mergeTables, sameTables, stable, syncedPart, type TableRows } from '@/data/merge';

const w = (id: string, date: string, kg: number, note = '') => ({ id, date, loggedAt: `${date}T08:00:00Z`, kg, note });
const prefs = (extra: Record<string, unknown>) => ({ id: 'me', units: 'imperial', theme: 'dark', haptics: true, ...extra });

describe('merging two devices', () => {
  test('a change on one side wins, and nothing else moves', () => {
    const base: TableRows = { weights: [w('a', '2026-12-01', 100)] };
    const local: TableRows = { weights: [w('a', '2026-12-01', 100), w('b', '2026-12-02', 99)] };
    const remote: TableRows = { weights: [w('a', '2026-12-01', 100, 'after the gym')] };
    const out = mergeTables(base, local, remote);
    expect(out.weights).toEqual([w('a', '2026-12-01', 100, 'after the gym'), w('b', '2026-12-02', 99)]);
  });

  test('a deletion on either side sticks', () => {
    const base: TableRows = { weights: [w('a', '2026-12-01', 100), w('b', '2026-12-02', 99)] };
    expect(mergeTables(base, { weights: [w('b', '2026-12-02', 99)] }, base).weights).toEqual([w('b', '2026-12-02', 99)]);
    expect(mergeTables(base, base, { weights: [w('a', '2026-12-01', 100)] }).weights).toEqual([w('a', '2026-12-01', 100)]);
  });

  test('an edit beats a deletion, so nothing you changed is lost', () => {
    const base: TableRows = { weights: [w('a', '2026-12-01', 100)] };
    expect(mergeTables(base, { weights: [w('a', '2026-12-01', 98)] }, { weights: [] }).weights).toEqual([w('a', '2026-12-01', 98)]);
  });

  test('different fields changed on each device are both kept', () => {
    const base: TableRows = { preferences: [prefs({})] };
    const local: TableRows = { preferences: [prefs({ theme: 'light' })] };
    const remote: TableRows = { preferences: [prefs({ units: 'metric' })] };
    expect(mergeTables(base, local, remote).preferences).toEqual([prefs({ theme: 'light', units: 'metric' })]);
  });

  test('the same field changed on both: this device wins', () => {
    const base: TableRows = { preferences: [prefs({})] };
    expect(mergeTables(base, { preferences: [prefs({ theme: 'light' })] }, { preferences: [prefs({ theme: 'system' })] }).preferences![0].theme).toBe('light');
  });

  test('a new device joining never overwrites the backup with its blank defaults', () => {
    const local: TableRows = { profile: [{ id: 'me', firstName: '', onboardedAt: null }], weights: [] };
    const remote: TableRows = { profile: [{ id: 'me', firstName: 'Alex', onboardedAt: '2026-11-01' }], weights: [w('a', '2026-12-01', 100)] };
    const out = mergeTables(null, local, remote);
    expect(out.profile).toEqual(remote.profile);
    expect(out.weights).toEqual(remote.weights);
  });

  test('with no base, both sides add and nothing is deleted', () => {
    const out = mergeTables(null, { weights: [w('a', '2026-12-01', 100)] }, { weights: [w('b', '2026-12-02', 99)] });
    expect(out.weights!.map((r) => r.id)).toEqual(['a', 'b']);
  });

  test('two devices filling the same slot keep one row', () => {
    const base: TableRows = { plans: [] };
    const local: TableRows = { plans: [{ id: 'p1', date: '2026-12-18', slot: 'lunch', mealId: 'tacos' }] };
    const remote: TableRows = { plans: [{ id: 'p2', date: '2026-12-18', slot: 'lunch', mealId: 'chili' }] };
    expect(mergeTables(base, local, remote).plans).toEqual(local.plans);
  });

  test('sets never outlive their workout', () => {
    const session = { id: 's1', date: '2026-12-18', status: 'completed' };
    const set = { id: 'x1', sessionId: 's1', setIndex: 0 };
    const base: TableRows = { sessions: [session], sets: [] };
    const local: TableRows = { sessions: [session], sets: [set] };
    const remote: TableRows = { sessions: [], sets: [] };
    const out = mergeTables(base, local, remote);
    expect(out.sessions).toEqual([]);
    expect(out.sets).toEqual([]);
  });

  test('reminder bookkeeping and progress photos stay on their own device', () => {
    const note = { id: 'n1', date: '2026-12-18', category: 'gym', itemId: null, fireAt: 'x', status: 'scheduled' };
    const photo = { id: 'ph', date: '2026-12-18', file: 'a.jpg', note: '' };
    const out = mergeTables(null, { notifications: [note], photos: [photo] }, { notifications: [], photos: [] });
    expect(out.notifications).toEqual([note]);
    expect(out.photos).toEqual([photo]);
    expect(syncedPart(out).notifications).toBeUndefined();
    expect(syncedPart(out).photos).toBeUndefined();
  });

  test('comparisons ignore key and row order', () => {
    expect(stable({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(stable({ a: [2, { c: 2, d: 1 }], b: 1 }));
    expect(sameTables({ weights: [w('a', '1', 1), w('b', '2', 2)] }, { weights: [w('b', '2', 2), w('a', '1', 1)] })).toBe(true);
  });
});
