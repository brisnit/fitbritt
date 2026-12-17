import { del, get, put } from '@vercel/blob';
import { send as enqueue } from '@vercel/queue';
import { sendNotification } from 'web-push';
import type { Deps, Plan } from './push.js';

export const TOPIC = 'reminders';
const path = (device: string) => `devices/${device}.json`;
const env = process.env;

/** Off until every setting is there, so an unfinished setup can't half work. */
export const ready = () => !!(env.PUSH_CODE && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);

export const deps: Deps = {
  code: ready() ? env.PUSH_CODE : undefined,
  now: () => Date.now(),
  read: async (device) => {
    const r = await get(path(device), { access: 'private', useCache: false });
    return r?.stream ? (await new Response(r.stream).json()) as Plan : null;
  },
  write: async (device, plan) => { await put(path(device), JSON.stringify(plan), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' }); },
  remove: (device) => del(path(device)),
  queue: async (message, delaySeconds) => {
    await enqueue(TOPIC, message, { delaySeconds, retentionSeconds: delaySeconds + 43_200, idempotencyKey: `${message.key}:${Math.ceil((message.at - Date.now()) / 3_600_000)}` });
  },
  send: async (to, payload) => {
    try {
      const r = await sendNotification(to, payload, {
        TTL: 1800, urgency: 'high', timeout: 10_000,
        vapidDetails: { subject: env.VAPID_SUBJECT!, publicKey: env.VAPID_PUBLIC_KEY!, privateKey: env.VAPID_PRIVATE_KEY! },
      });
      return r.statusCode;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status) return status;
      throw new Error('The push service couldn’t be reached'); // The original error can include the address, which stays out of the logs.
    }
  },
};
