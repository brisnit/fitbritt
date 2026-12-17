import { IDBFactory } from 'fake-indexeddb';
import { createBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { DEFAULT_PREFERENCES } from '../src/data/defaults';
import { ConnectionLost, Idb } from '../src/data/idb';
import { MIGRATIONS } from '../src/data/migrations';
import { CHILDREN, NULLABLE, UNIQUE } from '../src/data/rules';
import { ALL_TABLES, snake } from '../src/data/schema';
import { SqlStore, type Repos, type Store } from '../src/data/store';
import { WebStore } from '../src/data/webStore';
import { createActions } from '../src/state/actions';
import { nodeDriver, webStore } from './helpers/db';

type Name = keyof typeof ALL_TABLES;
const NAMES = Object.keys(ALL_TABLES) as Name[];
const weight = (id: string, kg = 180, date = '2026-01-05') => ({ id, date, loggedAt: `${date}T08:00:00.000Z`, kg, note: '' });
const session = (id: string, status: 'active' | 'completed' = 'completed') => ({ id, date: '2026-01-05', templateId: null, name: 'Gym', mode: 'full' as const, status, startedAt: 'x', endedAt: null, minutes: 30, stopReason: null, saunaMinutes: null, state: null });
const set = (id: string, sessionId: string) => ({ id, sessionId, exerciseId: 'chest-press', machineId: null, setIndex: 1, plannedReps: 10, reps: 10, load: 50, unit: 'lb' as const, completedAt: 'x' });

describe('the rules match the phone’s database', () => {
  test('nullable columns, unique sets and parents', async () => {
    const d = nodeDriver();
    await SqlStore.open(d);
    for (const name of NAMES) {
      const { name: table, key, columns } = ALL_TABLES[name];
      const info = await d.all<{ name: string; notnull: number; pk: number }>(`PRAGMA table_info(${table})`);
      const nullable = Object.keys(columns).filter((c) => { const i = info.find((x) => x.name === snake(c))!; return !i.notnull && !i.pk; });
      expect([name, [...nullable].sort()]).toEqual([name, [...(NULLABLE[name] ?? [])].sort()]);
      expect(info.length).toBe(Object.keys(columns).length);
      const indexes = (await d.all<{ name: string; unique: number; origin: string }>(`PRAGMA index_list(${table})`)).filter((i) => i.unique && i.origin === 'u');
      const cols = await Promise.all(indexes.map(async (i) => (await d.all<{ name: string }>(`PRAGMA index_info(${i.name})`)).map((c) => c.name)));
      expect([name, cols]).toEqual([name, UNIQUE[name] ? [UNIQUE[name]!.map(snake)] : []]);
      const parents = await d.all<{ table: string; from: string; on_delete: string }>(`PRAGMA foreign_key_list(${table})`);
      expect(parents.map((f) => [f.table, f.from, f.on_delete])).toEqual(CHILDREN.filter((c) => c.table === name).map((c) => [ALL_TABLES[c.parent].name, snake(c.column), 'CASCADE']));
      expect(key in columns).toBe(true);
    }
  });

  // Every one of these must be refused by both, and leave nothing behind.
  const refused: [string, (r: Repos) => Promise<unknown>][] = [
    ['too light', (r) => r.weights.put(weight('a', 10))],
    ['not a number', (r) => r.weights.put(weight('a', NaN))],
    ['missing date', (r) => r.weights.put({ ...weight('a'), date: null as unknown as string })],
    ['two active workouts', async (r) => { await r.sessions.put(session('a', 'active')); await r.sessions.put(session('b', 'active')); }],
    ['a set without a workout', (r) => r.sets.put(set('x', 'nope'))],
    ['a second profile', async (r) => r.preferences.put({ ...DEFAULT_PREFERENCES, id: 'you' as 'me' })],
    ['two meals in one slot', async (r) => { for (const id of ['a', 'b']) await r.plans.put({ id, date: '2026-01-05', slot: 'lunch', mealId: 'm' }); }],
    ['a failure after a good change', async (r) => { await r.weights.put(weight('ok')); throw new Error('stop'); }],
  ];
  test.each(refused)('refuses %s', async (_, work) => {
    for (const store of [await SqlStore.open(nodeDriver()), await webStore()] as Store[]) {
      await expect(store.write(work)).rejects.toThrow();
      for (const name of NAMES) expect(store.snapshot[name]).toEqual([]);
      await store.write((r) => r.weights.put(weight('after'))); // Still usable.
      expect(store.snapshot.weights).toHaveLength(1);
    }
  });

  test('both give the same rows, in the same order', async () => {
    const run = async (store: Store) => {
      await store.write(async (r) => {
        for (const [id, date] of [['c', '2026-01-03'], ['a', '2026-01-01'], ['b', '2026-01-03'], ['d', '2026-01-02']]) await r.weights.put(weight(id, 180, date));
        await r.weights.put(weight('c', 190, '2026-01-03'));
        await r.weights.remove('a');
        await r.weights.put(weight('a', 181, '2026-01-04'));
        await r.sessions.put(session('s')); await r.sets.put(set('x', 's')); await r.sets.put(set('y', 's'));
        await r.days.put({ date: '2026-01-05', rough: true, simplified: false, notifications: 'normal', focus: undefined as unknown as null, skippedItems: ['gym'] });
        await r.mealLogs.put({ id: 'm', date: '2026-01-05', slot: 'lunch', mealId: null, label: 'x', kind: 'other', fullness: null, loggedAt: 'x' });
      });
      return store.write(async (r) => ({
        all: await r.weights.all(), desc: await r.weights.all({ orderBy: 'date', desc: true }), asc: await r.weights.all({ orderBy: 'date', limit: 3 }),
        range: await r.weights.all({ where: { date: { from: '2026-01-02', to: '2026-01-03' } }, orderBy: 'date' }), none: await r.mealLogs.all({ where: { mealId: null } }),
        day: await r.days.get('2026-01-05'), rough: await r.days.all({ where: { rough: true } }), sets: await r.sets.all({ where: { sessionId: 's' } }), missing: await r.weights.get('zzz'),
      }));
    };
    expect(await run(await webStore())).toEqual(await run(await SqlStore.open(nodeDriver())));
  });

  test('removing a workout removes its sets', async () => {
    const store = await webStore();
    await store.write(async (r) => { await r.sessions.put(session('s')); await r.sets.put(set('x', 's')); });
    await store.write((r) => r.sessions.remove('s'));
    expect(store.snapshot.sets).toEqual([]);
  });
});

describe('keeping data safe in a browser', () => {
  test('everything is there after closing and opening again, in the same order', async () => {
    const f = new IDBFactory();
    const a = await webStore(f);
    await createActions(a).ensureDefaults();
    await a.write(async (r) => { for (const id of ['z', 'a', 'm']) await r.weights.put(weight(id)); });
    const before = a.snapshot;
    await a.close();
    expect((await webStore(f)).snapshot).toEqual(before);
  });

  test('two tabs saving at once both keep their changes', async () => {
    const f = new IDBFactory();
    const [a, b] = [await webStore(f), await webStore(f)];
    await Promise.all([a, b].flatMap((s, i) => [1, 2, 3].map((n) => s.write((r) => r.weights.put(weight(`${i}-${n}`))))));
    await Promise.all([a.catchUp(), b.catchUp()]);
    const ids = (s: Store) => s.snapshot.weights.map((w) => w.id).sort();
    expect(ids(a)).toEqual(['0-1', '0-2', '0-3', '1-1', '1-2', '1-3']);
    expect(ids(b)).toEqual(ids(a));
  });

  test('a decision made from old data is made again', async () => {
    const f = new IDBFactory();
    const [a, b] = [await webStore(f), await webStore(f)];
    const start = (s: Store) => createActions(s, () => new Date('2026-01-05T10:00:00'));
    await start(a).ensureDefaults(); await b.catchUp();
    await start(a).startWorkout('full'); await start(b).startWorkout('full');
    expect(b.snapshot.sessions).toHaveLength(1);
  });

  test('erasing in one tab doesn’t let another bring the data back', async () => {
    const f = new IDBFactory();
    const [a, b] = [await webStore(f), await webStore(f)];
    await a.write((r) => r.weights.put(weight('old')));
    await b.catchUp();
    await a.db.clear();
    await b.write((r) => r.weights.put(weight('new')));
    expect((await webStore(f)).snapshot.weights.map((w) => w.id)).toEqual(['new']);
  });

  test.each([['before', false], ['after', true]])('a connection lost %s the save lands saves exactly once', async (_, landed) => {
    const db = WebStore.database('x', { factory: new IDBFactory(), timeoutMs: 1000 });
    const store = await WebStore.open(db);
    const real = db.run.bind(db);
    let broken = true;
    let runs = 0;
    db.run = (async (...args: Parameters<Idb['run']>) => {
      if (!broken) return real(...args);
      broken = false;
      if (landed) await real(...args);
      throw new ConnectionLost('gone');
    }) as Idb['run'];
    await store.write((r) => { runs++; return r.weights.put(weight('w')); });
    expect(runs).toBe(1);
    expect(store.snapshot.weights).toHaveLength(1);
  });

  test('running out of room says so and changes nothing', async () => {
    const db = WebStore.database('x', { factory: new IDBFactory() });
    const store = await WebStore.open(db);
    const real = db.run.bind(db);
    db.run = (async () => { throw Object.assign(new Error(), { name: 'QuotaExceededError' }); }) as Idb['run'];
    await expect(store.write((r) => r.weights.put(weight('w')))).rejects.toThrow('no room left');
    db.run = real;
    expect(store.snapshot.weights).toEqual([]);
  });

  test('a browser that hangs or has no storage gives an answer, not a wait', async () => {
    const stuck = { open: () => ({}) } as unknown as IDBFactory;
    await expect(WebStore.open(WebStore.database('x', { factory: stuck, timeoutMs: 20 }))).rejects.toThrow('didn’t answer');
    let tries = 0;
    const f = new IDBFactory();
    const slow = { open: (n: string, v: number) => (++tries === 1 ? {} : f.open(n, v)) } as unknown as IDBFactory;
    expect((await WebStore.open(WebStore.database('x', { factory: slow, timeoutMs: 50 }))).snapshot.weights).toEqual([]);
  });

  const put = (db: Idb, rows: [Name, object][], schema: number) => db.run(['rows', 'meta'], 'readwrite', async (store) => {
    rows.forEach(([table, row], i) => { const key = (row as Record<string, string>)[ALL_TABLES[table].key]; store('rows').put({ table, key, seq: i, row }, [table, key]); });
    store('meta').put(schema, 'schema'); store('meta').put('r1', 'rev');
  });
  test('older data is upgraded, and a copy of it is kept', async () => {
    const db = WebStore.database('x', { factory: new IDBFactory() });
    const { weeklyTarget: _, ...old } = DEFAULT_PREFERENCES;
    await put(db, [['preferences', { ...old, id: 'me', workoutDays: [1, 2, 3, 4] }]], 1);
    const store = await WebStore.open(db);
    expect(store.snapshot.preferences[0].weeklyTarget).toBe(4);
    expect((await store.copies()).map((c) => c.reason)).toEqual(['update']);
    await store.write((r) => r.weights.put(weight('w')));
  });
  test('newer data is left alone', async () => {
    const db = WebStore.database('x', { factory: new IDBFactory() });
    await put(db, [], MIGRATIONS.length + 1);
    await expect(WebStore.open(db)).rejects.toThrow('newer version');
  });

  test('a backup moves between phone and web, and a bad restore changes nothing', async () => {
    const phone = await SqlStore.open(nodeDriver());
    await createActions(phone).ensureDefaults();
    await phone.write(async (r) => { await r.weights.put(weight('w')); await r.sessions.put(session('s')); await r.sets.put(set('x', 's')); });
    const text = JSON.stringify(createBackup(phone.snapshot));
    const web = await webStore();
    await restoreBackup(web, parseBackup(text));
    expect(web.snapshot).toEqual(phone.snapshot);
    const bad = parseBackup(text); (bad.tables.weights![0] as { kg: number }).kg = 1;
    await expect(restoreBackup(web, bad)).rejects.toThrow();
    expect(web.snapshot).toEqual(phone.snapshot);
    await restoreBackup(phone, parseBackup(JSON.stringify(createBackup(web.snapshot))));
    expect(phone.snapshot).toEqual(web.snapshot);
  });

  test('safety copies: the newest five are kept and can be put back', async () => {
    const store = await webStore();
    for (let n = 1; n <= 7; n++) { await store.write((r) => r.weights.put(weight(`w${n}`))); await store.saveCopy('daily', new Date(2026, 0, n)); }
    const copies = await store.copies();
    expect(copies).toHaveLength(5);
    const oldest = await store.readCopy(copies[4].id);
    await store.write((r) => r.weights.clear());
    await restoreBackup(store, { app: 'fitbritt', exportedAt: '', photos: {}, ...oldest });
    expect(store.snapshot.weights.map((w) => w.id)).toEqual(['w1', 'w2', 'w3']);
  });
});
