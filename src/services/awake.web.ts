import { useEffect } from 'react';

/** Keeps the screen on. Browsers let go of it whenever the app is hidden, so it's asked for again on return. */
export function useStayAwake(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async () => {
      if (document.hidden || !navigator.wakeLock) return;
      const next = await navigator.wakeLock.request('screen').catch(() => null); // Refused on low battery. The workout still works.
      if (over) void next?.release(); else lock = next;
    };
    const visible = () => { void ask(); };
    visible();
    document.addEventListener('visibilitychange', visible);
    return () => { over = true; document.removeEventListener('visibilitychange', visible); void lock?.release().catch(() => undefined); };
  }, []);
}
