import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Sends the web app's reminders at the right time. It knows three things about a device: where to send, and for
 * each reminder a time and a meaningless key. No names, wording, weights, meals or workouts ever come here.
 *
 * A change saves the new list of keys. Each key is also queued for its time, and when that comes it's sent only
 * if it's still on the list, so a finished reminder never arrives.
 */
export interface Item { key: string; at: number }
export interface Subscription { endpoint: string; keys: { p256dh: string; auth: string } }
export interface Plan { subscription: Subscription; items: Item[] }
export interface Queued { device: string; key: string; at: number }

export interface Deps {
  code: string | undefined;
  now: () => number;
  read: (device: string) => Promise<Plan | null>;
  write: (device: string, plan: Plan) => Promise<void>;
  remove: (device: string) => Promise<void>;
  queue: (message: Queued, delaySeconds: number) => Promise<void>;
  /** Resolves to the push service's HTTP status. */
  send: (to: Subscription, payload: string) => Promise<number>;
}

const MAX_ITEMS = 64;
const MAX_AHEAD = 22 * 86_400_000;
/** The queue holds a message for 7 days at most. Anything later is put back on it when this runs out. */
const LONGEST_DELAY_S = 6 * 86_400;
const TOO_LATE = 30 * 60_000;
/** Only real push services, so this can't be used to send requests anywhere else. */
const HOSTS = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];

const reply = (status: number, body: object = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const hash = (s: string) => createHash('sha256').update(s).digest();
const text = (v: unknown, pattern: RegExp): v is string => typeof v === 'string' && pattern.test(v);

function validSubscription(s: unknown): s is Subscription {
  const x = s as Subscription | null;
  if (!text(x?.endpoint, /^https:\/\/.{10,1000}$/) || !text(x?.keys?.p256dh, /^[\w-]{80,100}=*$/) || !text(x?.keys?.auth, /^[\w-]{16,40}=*$/)) return false;
  try { const url = new URL(x.endpoint); return !url.port && HOSTS.some((h) => h.test(url.hostname)); } catch { return false; }
}

const delay = (at: number, now: number) => Math.min(LONGEST_DELAY_S, Math.max(0, Math.round((at - now) / 1000)));

export async function handle(request: Request, d: Deps): Promise<Response> {
  if (!d.code) return reply(503);
  const raw = await request.text();
  if (raw.length > 16_384) return reply(413);
  let body: { code?: unknown; device?: unknown; subscription?: unknown; items?: unknown };
  try { body = JSON.parse(raw); } catch { return reply(400); }
  if (typeof body?.code !== 'string' || !timingSafeEqual(hash(body.code), hash(d.code))) return reply(401);
  if (!text(body.device, /^[0-9a-f]{32}$/)) return reply(400);
  const { device } = body as { device: string };
  if (request.method === 'DELETE') { await d.remove(device); return reply(200); }

  const now = d.now();
  const items = body.items as Item[];
  if (!validSubscription(body.subscription) || !Array.isArray(items) || items.length > MAX_ITEMS) return reply(400);
  if (!items.every((i) => text(i?.key, /^[0-9a-f]{24}$/) && Number.isFinite(i.at) && i.at < now + MAX_AHEAD)) return reply(400);
  const before = new Set((await d.read(device))?.items.map((i) => i.key));
  // Queue first. If that fails halfway the list isn't saved, so the next try queues them again.
  for (const { key, at } of items) if (!before.has(key) && at > now - 60_000) await d.queue({ device, key, at }, delay(at, now));
  const { endpoint, keys } = body.subscription;
  await d.write(device, { subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, items: items.map(({ key, at }) => ({ key, at })) });
  return reply(200);
}

/** Runs when a queued reminder is due. Throwing makes the queue try again. */
export async function deliver(message: Queued, d: Deps): Promise<'sent' | 'cancelled' | 'late' | 'requeued' | 'gone'> {
  const plan = await d.read(message.device);
  if (!plan?.items.some((i) => i.key === message.key)) return 'cancelled';
  const now = d.now();
  if (message.at - now > 30_000) { await d.queue(message, delay(message.at, now)); return 'requeued'; }
  if (now - message.at > TOO_LATE) return 'late';
  const status = await d.send(plan.subscription, JSON.stringify({ key: message.key }));
  if (status === 404 || status === 410) { await d.remove(message.device); return 'gone'; }
  if (status >= 300) throw new Error(`The push service answered ${status}`);
  return 'sent';
}
