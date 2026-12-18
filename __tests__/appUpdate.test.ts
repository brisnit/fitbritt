/**
 * Runs public/boot.js against a pretend browser to check how the web app finds and applies updates. The real
 * browser runs are in the PWA checks; these pin down the rules: when it checks, what it compares, and that it
 * never reloads mid-workout or touches saved data.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const BOOT = readFileSync(join(__dirname, '..', 'public', 'boot.js'), 'utf8');
const MINE = 'aaaaaaaaaaaa';
const NEWER = 'bbbbbbbbbbbb';

type Listener = (e?: unknown) => void;
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function browser({ live = MINE as string | null, online = true, path = '/', newWorker = false, kept = {} as Record<string, string> } = {}) {
  let now = 1_000_000;
  const on: Record<string, Listener[]> = {};
  const docOn: Record<string, Listener[]> = {};
  const listen = (map: Record<string, Listener[]>) => (n: string, f: Listener) => { (map[n] ??= []).push(f); };
  const fire = (map: Record<string, Listener[]>, n: string, e?: unknown) => (map[n] ?? []).forEach((f) => f(e));
  const worker = (state = 'installing') => {
    const w = { state, posted: [] as unknown[], on: {} as Record<string, Listener[]>, postMessage: (m: unknown) => { w.posted.push(m); }, addEventListener: (n: string, f: Listener) => { (w.on[n] ??= []).push(f); } };
    return w;
  };
  type Worker = ReturnType<typeof worker>;
  const reg = {
    waiting: null as Worker | null, installing: null as Worker | null, updates: 0, on: {} as Record<string, Listener[]>,
    addEventListener: (n: string, f: Listener) => { (reg.on[n] ??= []).push(f); },
    update: async () => {
      reg.updates++;
      if (newWorker && !reg.installing && !reg.waiting) { reg.installing = worker(); fire(reg.on, 'updatefound'); }
    },
  };
  const env = {
    live, online, fetches: [] as string[], reloads: 0, storage: 0, swapped: 0,
    hidden: false, activeElement: null as { tagName: string } | null, path,
  };
  class FakeDate extends Date { static now() { return now; } constructor(...a: []) { super(...(a.length ? a : [now] as unknown as [])); } }
  const doc = {
    get hidden() { return env.hidden; }, get activeElement() { return env.activeElement; },
    getElementById: () => null,
    querySelector: (q: string) => (q.includes('fitbritt-version') ? { content: MINE } : q.includes('fitbritt-built') ? { content: '2026-12-18' } : null),
    addEventListener: listen(docOn),
  };
  const win: Record<string, unknown> = {};
  Object.assign(win, {
    addEventListener: listen(on), dispatchEvent: (e: { type: string }) => fire(on, e.type),
  });
  const sandbox = {
    window: win, document: doc, Date: FakeDate, Promise, Event: class { constructor(public type: string) {} },
    setTimeout: () => 0, setInterval: () => 0,
    sessionStorage: { getItem: () => null, setItem: () => {} },
    localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } },
    location: { get pathname() { return env.path; }, reload: () => { env.reloads++; }, port: '' },
    get indexedDB() { env.storage++; return undefined; },
    get caches() { env.storage++; return undefined; },
    navigator: {
      get onLine() { return env.online; },
      serviceWorker: { controller: {}, addEventListener: (n: string, f: Listener) => { if (n === 'controllerchange') win.swap = f; }, register: async () => reg },
    },
    fetch: async (url: string) => {
      env.fetches.push(url);
      if (!env.online || env.live === null) throw new Error('offline');
      return { ok: true, json: async () => ({ version: env.live }) };
    },
  };
  Object.assign(win, sandbox);
  env.storage = 0; // copying the pretend window read them; count only what boot.js does
  runInNewContext(BOOT, sandbox);
  const fb = () => win.fitbritt as {
    ready(): void; state(): { installed: string | null; latest: string | null; status: string; built: string | null };
    check(): Promise<unknown>; busy(y: boolean): void; update(): boolean; updateReady: boolean;
  };
  return {
    env, reg, fb, worker, flush,
    advance: (ms: number) => { now += ms; },
    hide: () => { env.hidden = true; fire(docOn, 'visibilitychange'); },
    show: () => { env.hidden = false; fire(docOn, 'visibilitychange'); },
    finishDownload: () => { const w = reg.installing!; w.state = 'installed'; reg.waiting = w; reg.installing = null; (w.on.statechange ?? []).forEach((f) => f()); return w; },
    events: () => (on['fitbritt:update'] ?? []).length,
  };
}

describe('web app updates', () => {
  it('checks the live version as soon as the app opens', async () => {
    const b = browser();
    b.fb().ready();
    await b.flush();
    expect(b.env.fetches).toHaveLength(1);
    expect(b.env.fetches[0]).toMatch(/^\/version\.json\?\d+$/);
    expect(b.reg.updates).toBe(1);
    expect(b.fb().state()).toMatchObject({ installed: MINE, latest: MINE, status: 'current', built: '2026-12-18' });
  });

  it('checks again when the app comes back from the background, at most once a minute', async () => {
    const b = browser();
    b.fb().ready();
    await b.flush();
    b.hide(); b.advance(20_000); b.show(); await b.flush();
    expect(b.env.fetches).toHaveLength(1);
    b.hide(); b.advance(61_000); b.show(); await b.flush();
    expect(b.env.fetches).toHaveLength(2);
  });

  it('downloads a newer version and offers it instead of reloading mid-use', async () => {
    const b = browser({ live: NEWER, newWorker: true });
    b.fb().ready();
    await b.flush();
    expect(b.fb().state()).toMatchObject({ installed: MINE, latest: NEWER, status: 'downloading' });
    const w = b.finishDownload();
    expect(b.fb().state().status).toBe('ready');
    expect(b.fb().updateReady).toBe(true);
    expect(w.posted).toEqual([]);
    expect(b.env.reloads).toBe(0);
    expect(b.fb().update()).toBe(true);
    expect(w.posted).toEqual([{ type: 'activate' }]);
  });

  it('switches straight away when an update was already waiting at launch', async () => {
    const b = browser();
    b.reg.waiting = b.worker('installed');
    await b.flush();
    expect(b.reg.waiting.posted).toEqual([{ type: 'activate' }]);
  });

  it('never updates during a workout, even when asked', async () => {
    const b = browser({ live: NEWER, newWorker: true });
    b.fb().ready();
    await b.flush();
    const w = b.finishDownload();
    b.fb().busy(true);
    expect(b.fb().update()).toBe(false);
    b.hide(); b.advance(10 * 60_000); b.show(); await b.flush();
    expect(w.posted).toEqual([]);
    b.fb().busy(false);
    expect(b.fb().update()).toBe(true);
    expect(w.posted).toEqual([{ type: 'activate' }]);
  });

  it('remembers a workout in progress, so reopening the app mid-workout doesn’t switch either', async () => {
    const kept: Record<string, string> = {};
    const first = browser({ kept });
    first.fb().busy(true);
    expect(kept['fitbritt.workout']).toBe('1');
    const b = browser({ kept, path: '/workout' });
    b.reg.waiting = b.worker('installed');
    await b.flush();
    expect(b.reg.waiting.posted).toEqual([]);
    expect(b.fb().state().status).toBe('ready');
    b.fb().busy(false);
    expect(kept['fitbritt.workout']).toBeUndefined();
    expect(b.fb().update()).toBe(true);
    expect(b.reg.waiting.posted).toEqual([{ type: 'activate' }]);
  });

  it('doesn’t switch on return while a workout screen or a text box is open', async () => {
    for (const setup of [(b: ReturnType<typeof browser>) => { b.env.path = '/session'; }, (b: ReturnType<typeof browser>) => { b.env.activeElement = { tagName: 'INPUT' }; }]) {
      const b = browser({ live: NEWER, newWorker: true, path: '/workout' });
      b.fb().ready();
      await b.flush();
      const w = b.finishDownload();
      setup(b);
      b.hide(); b.advance(10 * 60_000); b.show(); await b.flush();
      expect(w.posted).toEqual([]);
    }
  });

  it('switches on return to a main screen after a while away, when nothing is in progress', async () => {
    const b = browser({ live: NEWER, newWorker: true, path: '/progress' });
    b.fb().ready();
    await b.flush();
    const w = b.finishDownload();
    b.hide(); b.advance(10 * 60_000); b.show(); await b.flush();
    expect(w.posted).toEqual([{ type: 'activate' }]);
  });

  it('says so when offline, and keeps working', async () => {
    const b = browser({ online: false });
    b.fb().ready();
    await b.flush();
    expect(b.fb().state().status).toBe('offline');
    b.env.online = true;
    await b.fb().check();
    expect(b.fb().state().status).toBe('current');
  });

  it('lets the person check by hand', async () => {
    const b = browser();
    b.fb().ready();
    await b.flush();
    const before = b.env.fetches.length;
    await b.fb().check();
    expect(b.env.fetches.length).toBe(before + 1);
  });

  it('never reads or clears saved data while checking or updating', async () => {
    const b = browser({ live: NEWER, newWorker: true });
    b.fb().ready();
    await b.flush();
    b.finishDownload();
    await b.fb().check();
    b.fb().update();
    expect(b.env.storage).toBe(0);
  });
});

describe('the service worker', () => {
  const SW = readFileSync(join(__dirname, '..', 'web', 'sw.js'), 'utf8');
  it('only ever deletes its own app caches, never saved data or exercise clips', () => {
    expect(SW).not.toMatch(/indexedDB\.deleteDatabase|localStorage|clear\(\)/);
    expect(SW).toMatch(/n\.startsWith\(PREFIX\) && n !== CACHE/);
    expect(SW).toContain("const PREFIX = 'fitbritt-app-'");
  });
  it('never serves the version check from a cache', () => {
    expect(SW).toMatch(/url\.pathname === '\/version\.json'/);
  });
});
