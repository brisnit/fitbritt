import { usePathname } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { applyUpdate, onUpdateChange, setBusy, updateState, WEB, type UpdateState } from '../services/platform';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';
import { Button, Panel, Txt } from './ui';

/** Where this copy of the web app stands against the live one, kept current. */
let last: UpdateState | null = null;
let lastKey = '';
const snapshot = (): UpdateState => {
  const now = updateState();
  const key = JSON.stringify(now);
  if (key !== lastKey || !last) { lastKey = key; last = now; }
  return last;
};
export const useUpdate = (): UpdateState => useSyncExternalStore(onUpdateChange, snapshot, snapshot);

/** A short form of the version, enough to compare by eye. */
export const shortVersion = (v: string | null) => (v ? v.slice(0, 7) : 'unknown');

export const UPDATE_TEXT: Record<UpdateState['status'], string> = {
  idle: 'Not checked yet.',
  checking: 'Checking for updates…',
  current: 'You have the latest version.',
  downloading: 'A new version is downloading. It’ll be ready in a moment.',
  ready: 'A new version is ready.',
  offline: 'You’re offline, so FitBritt can’t check right now. Everything still works.',
  error: 'FitBritt couldn’t check just now. Try again in a moment.',
  unsupported: 'This browser updates FitBritt when you reload it.',
};

const TABS = /^\/(workout|food|progress|coach)?$/;

/** Tells the startup script about workouts, and offers a ready update anywhere except mid-workout. */
export function UpdateBanner() {
  const { s, attempt } = useApp();
  const update = useUpdate();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const busy = !!sel.activeSession(s);
  const [later, setLater] = useState<string | null>(null);
  useEffect(() => { setBusy(busy); }, [busy]);
  if (!WEB || update.status !== 'ready' || busy || later === (update.latest ?? 'ready') || /^\/(session|stop-workout|onboarding)/.test(path)) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + (TABS.test(path) ? 72 : space.m), alignItems: 'center', paddingHorizontal: space.m }}>
      <Panel tone="raised" style={{ width: '100%', maxWidth: 520, gap: space.s, padding: space.m, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } }}>
        <View accessibilityRole="alert" style={{ gap: 2 }}>
          <Txt v="strong">New version available</Txt>
          <Txt v="small" color="muted">Updating takes a second. Your data and history stay put.</Txt>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button style={{ flexGrow: 1 }} title="Update now" onPress={() => { void attempt(async () => { if (!applyUpdate()) throw new Error('Finish or stop your workout first, then update.'); }); }} />
          <Button kind="secondary" title="Later" onPress={() => setLater(update.latest ?? 'ready')} />
        </View>
      </Panel>
    </View>
  );
}
