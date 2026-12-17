import { handleCallback } from '@vercel/queue';
import { deps } from '../server/deps.js';
import { deliver, type Queued } from '../server/push.js';

/** Only the queue can call this. vercel.json connects the two. */
export const POST = handleCallback<Queued>(async (message) => { await deliver(message, deps); });
