import { deps, ready } from '../server/deps.js';
import { handle } from '../server/push.js';

/** The public key the app needs before it can ask for reminders, or 503 while they're switched off. */
export function GET(): Response {
  return ready() ? Response.json({ key: process.env.VAPID_PUBLIC_KEY }) : Response.json({}, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
export const POST = (request: Request) => handle(request, deps);
export const DELETE = (request: Request) => handle(request, deps);
