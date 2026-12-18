import { DEMOS } from '../content/media';
import { demoSource } from './demoSource.web';

/**
 * Exercise clips saved for offline use, in the same storage the service worker reads (web/sw.js). Clips hold no
 * personal information: they're the same public files for everyone.
 */
const MEDIA = 'fitbritt-media';
export const BUNDLED = false;
export const supported = () => typeof caches !== 'undefined';
const paths = (id: string) => { const s = demoSource(id); return s ? [s.video, s.poster] : []; };

/** Saved exercise ids, with how much space each takes. */
export async function saved(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!supported()) return out;
  const cache = await caches.open(MEDIA);
  for (const id of Object.keys(DEMOS)) {
    let bytes = 0;
    for (const p of paths(id)) { const r = await cache.match(p); if (!r) { bytes = -1; break; } bytes += (await r.clone().blob()).size; }
    if (bytes > 0) out.set(id, bytes);
  }
  return out;
}

/** Saves the clips for these exercises. Returns how many couldn't be saved, usually because you're offline. */
export async function download(ids: string[], progress?: (done: number, total: number) => void): Promise<number> {
  if (!supported()) return ids.length;
  const cache = await caches.open(MEDIA);
  const todo = [...new Set(ids)].filter((id) => DEMOS[id]);
  let failed = 0;
  for (const [n, id] of todo.entries()) {
    for (const p of paths(id)) {
      if (await cache.match(p)) continue;
      const r = await fetch(p).catch(() => null);
      if (r?.status === 200) await cache.put(p, r); else failed += 1;
    }
    progress?.(n + 1, todo.length);
  }
  return failed;
}

export async function remove(ids?: string[]): Promise<void> {
  if (!supported()) return;
  if (!ids) { await caches.delete(MEDIA); return; }
  const cache = await caches.open(MEDIA);
  for (const id of ids) for (const p of paths(id)) await cache.delete(p);
}

/** Drops clips that have since been replaced, so old copies don't take up space. */
export async function prune(): Promise<void> {
  if (!supported()) return;
  const cache = await caches.open(MEDIA);
  const current = new Set(Object.keys(DEMOS).flatMap(paths));
  for (const req of await cache.keys()) if (!current.has(new URL(req.url).pathname)) await cache.delete(req);
}

/** Fetches one clip ahead of time, such as the next exercise in a workout. Quietly does nothing offline. */
export const preload = (id: string) => { void download([id]).catch(() => {}); };

/** Rough space left for the app, when the browser says. */
export async function space(): Promise<{ used: number; quota: number } | null> {
  const e = await navigator.storage?.estimate?.().catch(() => null);
  return e?.quota ? { used: e.usage ?? 0, quota: e.quota } : null;
}
