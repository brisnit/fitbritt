/** Tiny settings for this browser. Reading or saving these must never stop the app, even with storage blocked. */
export function recall(key: string): string | null {
  try { return localStorage.getItem(`fitbritt.${key}`); } catch { return null; }
}
export function remember(key: string, value: string | null): void {
  try { if (value === null) localStorage.removeItem(`fitbritt.${key}`); else localStorage.setItem(`fitbritt.${key}`, value); } catch { /* nothing to do */ }
}
