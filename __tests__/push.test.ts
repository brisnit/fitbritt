import { deliver, handle, type Deps, type Plan, type Queued } from '../server/push';

const T0 = Date.parse('2026-01-05T12:00:00Z');
const MIN = 60_000, DAY = 86_400_000;
const device = 'a'.repeat(32);
const key = (n: number) => n.toString(16).padStart(24, '0');
const subscription = { endpoint: 'https://web.push.apple.com/QExampleExampleExample', keys: { p256dh: 'B'.repeat(87), auth: 'c'.repeat(22) } };

function setup(over: Partial<Deps> = {}) {
  const saved = new Map<string, Plan>(); const queued: [Queued, number][] = []; const sent: string[] = [];
  const t = { now: T0, status: 201 };
  const d: Deps = {
    code: 'lime-rower-1234', now: () => t.now, read: async (id) => saved.get(id) ?? null, write: async (id, p) => { saved.set(id, p); }, remove: async (id) => { saved.delete(id); },
    queue: async (m, s) => { queued.push([m, s]); }, send: async (_, payload) => { sent.push(payload); return t.status; }, ...over,
  };
  const post = (body: object, method = 'POST') => handle(new Request('https://x.test/api/push', { method, body: JSON.stringify({ code: 'lime-rower-1234', device, subscription, items: [], ...body }) }), d).then((r) => r.status);
  return { d, t, saved, queued, sent, post };
}

test('queues each reminder once, for its own time', async () => {
  const x = setup();
  const items = [{ key: key(1), at: T0 + 90 * MIN }, { key: key(2), at: T0 + 9 * DAY }];
  expect(await x.post({ items })).toBe(200);
  expect(await x.post({ items: [...items, { key: key(3), at: T0 + 10 * MIN }] })).toBe(200);
  expect(x.queued.map(([m, s]) => [m.key, s])).toEqual([[key(1), 5400], [key(2), 6 * 86400], [key(3), 600]]);
});

test('sends only a key, and only if it’s still wanted', async () => {
  const x = setup();
  await x.post({ items: [{ key: key(1), at: T0 + MIN }, { key: key(2), at: T0 + MIN }] });
  await x.post({ items: [{ key: key(2), at: T0 + MIN }] }); // The first was finished.
  x.t.now = T0 + MIN;
  expect(await deliver(x.queued[0][0], x.d)).toBe('cancelled');
  expect(await deliver(x.queued[1][0], x.d)).toBe('sent');
  expect(x.sent).toEqual([`{"key":"${key(2)}"}`]);
});

test('a reminder further out than the queue allows goes back on it', async () => {
  const x = setup();
  await x.post({ items: [{ key: key(1), at: T0 + 9 * DAY }] });
  x.t.now = T0 + 6 * DAY;
  expect(await deliver(x.queued[0][0], x.d)).toBe('requeued');
  expect(x.queued[1][1]).toBe(3 * 86400);
});

test('never sends late, retries a busy push service, and forgets a phone that’s gone', async () => {
  const x = setup();
  await x.post({ items: [{ key: key(1), at: T0 + MIN }] });
  const m = x.queued[0][0];
  x.t.now = T0 + 45 * MIN;
  expect(await deliver(m, x.d)).toBe('late');
  x.t.now = T0 + MIN; x.t.status = 503;
  await expect(deliver(m, x.d)).rejects.toThrow('503');
  x.t.status = 410;
  expect(await deliver(m, x.d)).toBe('gone');
  expect(x.saved.size).toBe(0);
});

test('a queue failure isn’t remembered as done', async () => {
  let fail = true;
  const queued: string[] = [];
  const x = setup({ queue: async (m) => { if (fail) throw new Error('down'); queued.push(m.key); } });
  const items = [{ key: key(1), at: T0 + MIN }];
  await expect(x.post({ items })).rejects.toThrow('down');
  fail = false;
  await x.post({ items });
  expect(queued).toEqual([key(1)]);
});

test('turns away strangers, bad requests and addresses that aren’t push services', async () => {
  const x = setup();
  expect(await x.post({ code: 'guess' })).toBe(401);
  expect(await x.post({ code: 'guess' }, 'DELETE')).toBe(401);
  expect(await x.post({ device: '../secrets' })).toBe(400);
  expect(await x.post({ items: [{ key: 'Lunch', at: T0 }] })).toBe(400);
  expect(await x.post({ items: Array.from({ length: 65 }, (_, i) => ({ key: key(i), at: T0 })) })).toBe(400);
  for (const endpoint of ['https://evil.example/aaaaaaaaaaaa', 'https://web.push.apple.com.evil.example/aaaa', 'http://web.push.apple.com/aaaaaaaaaa', 'https://web.push.apple.com:8443/aaaaaaaaaa']) {
    expect(await x.post({ subscription: { ...subscription, endpoint } })).toBe(400);
  }
  expect(x.saved.size + x.queued.length).toBe(0);
  expect(await setup({ code: undefined }).post({})).toBe(503);
});

test('turning reminders off removes everything', async () => {
  const x = setup();
  await x.post({ items: [{ key: key(1), at: T0 + MIN }] });
  expect(await x.post({}, 'DELETE')).toBe(200);
  expect(x.saved.size).toBe(0);
});
