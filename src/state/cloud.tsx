import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { currentAccount, loadProfile, onAccountChange, photoUri, type Account, type CloudProfile } from '../services/cloud/account';
import { CLOUD } from '../services/cloud/config';
import { keysSupported } from '../services/cloud/keys';
import { hasBackup, isUnlocked, Locked, linkFor, syncNow } from '../services/cloud/sync';
import { useApp } from './app';
import * as sel from './selectors';

export type BackupState = 'unknown' | 'none' | 'locked' | 'on' | 'unsupported';
export interface SyncInfo { state: 'idle' | 'syncing' | 'error' | 'waiting'; at: string | null; message: string | null }

export interface CloudValue {
  enabled: boolean;
  /** False until the saved sign-in has been read. */
  ready: boolean;
  account: Account | null;
  profile: CloudProfile | null;
  photo: string | null;
  /** Whose data is on this device. 'other' means a different account's, and then nothing syncs. */
  link: 'free' | 'mine' | 'other' | null;
  backup: BackupState;
  sync: SyncInfo;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const OFF: CloudValue = {
  enabled: false, ready: true, account: null, profile: null, photo: null, link: null, backup: 'unknown',
  sync: { state: 'idle', at: null, message: null }, refresh: async () => undefined, syncNow: async () => undefined,
};
const CloudContext = createContext<CloudValue>(OFF);
export const useCloud = () => use(CloudContext);

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

/** Accounts are optional. Without a configured server, or signed out, FitBritt behaves exactly as it always has. */
export function CloudProvider({ children }: { children: ReactNode }) {
  if (!CLOUD) return children;
  return <Connected>{children}</Connected>;
}

function Connected({ children }: { children: ReactNode }) {
  const { s, store, demo } = useApp();
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<CloudProfile | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [backup, setBackup] = useState<BackupState>('unknown');
  const [sync, setSync] = useState<SyncInfo>({ state: 'idle', at: null, message: null });
  const running = useRef(false);
  const working = !!sel.activeSession(s);

  useEffect(() => {
    let live = true;
    currentAccount().then((a) => { if (live) { setAccount(a); setReady(true); } }, () => { if (live) setReady(true); });
    const stop = onAccountChange((a) => { if (live) setAccount(a); });
    return () => { live = false; stop(); };
  }, []);

  const id = account?.id ?? null;
  const refresh = useCallback(async () => {
    if (!id) { setProfile(null); setPhoto(null); setBackup('unknown'); return; }
    const p = await loadProfile(id).catch(() => null);
    setProfile(p);
    setPhoto(p?.photoPath ? await photoUri(p.photoPath).catch(() => null) : null);
    if (!keysSupported()) { setBackup('unsupported'); return; }
    if (linkFor(id) === 'other') { setBackup('unknown'); return; }
    const exists = await hasBackup(id).catch(() => null);
    if (exists === null) return;
    setBackup(!exists ? 'none' : linkFor(id) === 'mine' && (await isUnlocked(id)) ? 'on' : 'locked');
  }, [id]);
  useEffect(() => { void refresh(); }, [refresh]);

  const run = useCallback(async (quiet: boolean) => {
    if (!id || demo || backup !== 'on' || linkFor(id) !== 'mine' || running.current) return;
    // A sync replaces data underneath the screen, so it never runs mid-workout. It catches up after.
    if (working) { setSync((x) => ({ ...x, state: 'waiting', message: 'Sync waits until your workout is done.' })); return; }
    running.current = true;
    if (!quiet) setSync((x) => ({ ...x, state: 'syncing', message: null }));
    try {
      const r = await syncNow(store, id);
      setSync({ state: 'idle', at: r.at, message: null });
    } catch (e) {
      if (e instanceof Locked) setBackup('locked');
      setSync((x) => ({ ...x, state: 'error', message: messageOf(e) }));
    } finally { running.current = false; }
  }, [id, demo, backup, working, store]);

  // Sync when the account is ready, when the app comes back, and a few seconds after any change.
  useEffect(() => { void run(true); }, [run]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') void run(true); });
    return () => sub.remove();
  }, [run]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void run(true); }, 4000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [s, run]);

  const value = useMemo<CloudValue>(() => ({
    enabled: true, ready, account, profile, photo, link: id ? linkFor(id) : null, backup, sync, refresh, syncNow: () => run(false),
  }), [ready, account, profile, photo, id, backup, sync, refresh, run]);
  return <CloudContext value={value}>{children}</CloudContext>;
}
