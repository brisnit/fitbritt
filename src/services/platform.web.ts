import type { InstallHelp, UpdateState } from './platform';

export { recall, remember } from './small.web';
export const WEB = true;

/** Set up by public/boot.js, which runs before the app. */
interface Boot {
  ready(): void; updateReady: boolean; update(): boolean; reload(): void;
  state?(): UpdateState; check?(): Promise<UpdateState>; busy?(yes: boolean): void;
}
interface PromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
declare global { interface Window { fitbritt?: Boot; fitbrittPrompt?: PromptEvent | null } }

export const installed = () => (navigator as { standalone?: boolean }).standalone === true || ['standalone', 'fullscreen'].some((m) => window.matchMedia?.(`(display-mode: ${m})`).matches);
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function installHelp(): InstallHelp {
  if (installed()) return null;
  return isApple() ? 'iphone' : window.fitbrittPrompt ? 'prompt' : 'menu';
}
export async function promptInstall(): Promise<boolean> {
  const event = window.fitbrittPrompt;
  if (!event) return false;
  window.fitbrittPrompt = null; // Browsers allow each one to be used once.
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}

export const started = () => window.fitbritt?.ready();
export const reloadApp = () => (window.fitbritt ? window.fitbritt.reload() : window.location.reload());
export function onUpdateChange(listener: () => void): () => void {
  window.addEventListener('fitbritt:update', listener);
  return () => window.removeEventListener('fitbritt:update', listener);
}
/** Older copies of boot.js only know about updateReady, so this still answers for them. */
export function updateState(): UpdateState {
  const b = window.fitbritt;
  if (b?.state) return b.state();
  return { installed: null, built: null, latest: null, status: b?.updateReady ? 'ready' : 'unsupported', checkedAt: null };
}
export const checkForUpdates = async (): Promise<UpdateState> => (window.fitbritt?.check ? window.fitbritt.check() : updateState());
export const setBusy = (yes: boolean) => window.fitbritt?.busy?.(yes);
export const applyUpdate = (): boolean => window.fitbritt?.update() ?? false;

/** A reminder tapped while the app was already open. */
export function onOpenUrl(listener: (url: string) => void): () => void {
  const sw = navigator.serviceWorker;
  if (!sw) return () => {};
  const on = (e: MessageEvent) => { if (e.data?.type === 'open' && typeof e.data.url === 'string' && e.data.url.startsWith('/')) listener(e.data.url); };
  sw.addEventListener('message', on);
  return () => sw.removeEventListener('message', on);
}
