import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import type { Snapshot, Store } from '../data/store';
import { seedDemo } from '../data/demo';
import { deleteKey, deleteStore, isDemo, openStore, setDemoFlag } from '../services/database';
import { forgetThisDevice } from '../services/cloud/account';
import { CLOUD } from '../services/cloud/config';
import { clearExports } from '../services/files';
import { setHaptics } from '../services/haptics';
import { forgetReminders, setupNotifications, syncNotifications } from '../services/notifications';
import { deleteAllPhotos } from '../services/photos';
import { WEB } from '../services/platform';
import { ThemeProvider } from '../theme';
import { createActions, type Actions } from './actions';
import { ask } from './dialog';
import * as sel from './selectors';

interface Ready { status: 'ready'; store: Store; actions: Actions; demo: boolean }
type State = { status: 'loading' } | { status: 'error'; message: string } | Ready;

interface AppValue {
  s: Snapshot; store: Store; actions: Actions; demo: boolean;
  /** Runs an action and shows a plain message if it fails. Resolves to false on failure. */
  attempt: (work: () => Promise<unknown>) => Promise<boolean>;
  setDemo: (on: boolean) => Promise<void>;
  eraseEverything: () => Promise<void>;
}
const AppContext = createContext<AppValue | null>(null);
export function useApp(): AppValue {
  const value = use(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

/** Alert.alert does nothing on web, so the web app draws its own (see components/dialogHost.tsx). */
export function notify(title: string, message?: string): void {
  if (WEB) void ask({ title, message });
  else Alert.alert(title, message);
}
export function confirm(title: string, message: string, action: string, destructive = false, cancel = 'Cancel'): Promise<boolean> {
  if (WEB) return ask({ title, message, action, destructive, cancel });
  return new Promise((resolve) => Alert.alert(title, message, [
    { text: cancel, style: 'cancel', onPress: () => resolve(false) },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

async function open(demo: boolean): Promise<Ready> {
  clearExports();
  const store = await openStore(demo);
  const actions = createActions(store);
  await actions.ensureDefaults();
  if (demo && !sel.profile(store.snapshot).onboardedAt) await seedDemo(store, new Date());
  return { status: 'ready', store, actions, demo };
}
// One open per launch, even when React mounts the provider twice in development.
let opening: Promise<Ready> | null = null;

export function AppProvider({ children, loading, failed }: { children: ReactNode; loading: ReactNode; failed: (message: string, retry: () => void, erase: () => void) => ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const load = useCallback((task: () => Promise<Ready>) => {
    opening = opening ?? task();
    opening.then(setState, (e) => { opening = null; setState({ status: 'error', message: messageOf(e) }); });
  }, []);
  useEffect(() => {
    setupNotifications().catch(() => undefined);
    load(async () => open(await isDemo()));
  }, [load]);

  const swap = useCallback(async (task: () => Promise<Ready>) => {
    setState({ status: 'loading' });
    opening = null;
    load(task);
    await opening;
  }, [load]);
  const erase = useCallback(() => swap(async () => {
    await forgetReminders();
    if (CLOUD) await forgetThisDevice();
    for (const demo of [false, true]) await deleteStore(demo).catch((e) => { if (WEB) throw e; }); // On a phone, a missing file is fine here.
    await deleteAllPhotos();
    await deleteKey();
    await setDemoFlag(false);
    return open(false);
  }), [swap]);

  if (state.status === 'loading') return <ThemeProvider mode="dark">{loading}</ThemeProvider>;
  if (state.status === 'error') {
    return <ThemeProvider mode="dark">{failed(state.message, () => { setState({ status: 'loading' }); load(async () => open(await isDemo())); }, () => { void erase(); })}</ThemeProvider>;
  }
  return <Connected ready={state} swap={swap} erase={erase}>{children}</Connected>;
}

function Connected({ ready, swap, erase, children }: { ready: Ready; swap: (t: () => Promise<Ready>) => Promise<void>; erase: () => Promise<void>; children: ReactNode }) {
  const { store, actions, demo } = ready;
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const p = sel.prefs(s);
  useEffect(() => { setHaptics(p.haptics); }, [p.haptics]);

  // Reminders follow the data: shortly after any change, and whenever the app comes back.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { syncNotifications(demo ? null : store).catch(() => undefined); }, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [s, store, demo]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') syncNotifications(demo ? null : store).catch(() => undefined); });
    return () => sub.remove();
  }, [store, demo]);

  const value = useMemo<AppValue>(() => ({
    s, store, actions, demo,
    attempt: async (work) => {
      try { await work(); return true; } catch (e) { notify('That didn’t work', messageOf(e)); return false; }
    },
    setDemo: (on) => swap(async () => { await store.close(); await setDemoFlag(on); if (on) await deleteStore(true).catch(() => undefined); return open(on); }),
    eraseEverything: async () => { await store.close(); await erase(); },
  }), [s, store, actions, demo, swap, erase]);

  return <AppContext value={value}><ThemeProvider mode={p.theme}>{children}</ThemeProvider></AppContext>;
}

/** The current time, refreshed on an interval and when the app returns to the front. */
export function useNow(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, everyMs);
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') tick(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [everyMs]);
  return now;
}
