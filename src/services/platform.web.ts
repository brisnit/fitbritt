import type { InstallHelp } from './platform';

export { recall, remember } from './small.web';
export const WEB = true;

/** Set up by public/boot.js, which runs before the app. */
interface Boot { ready(): void; updateReady: boolean; update(): void; reload(): void }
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
export function onUpdateReady(listener: () => void): () => void {
  if (window.fitbritt?.updateReady) listener();
  window.addEventListener('fitbritt:update', listener);
  return () => window.removeEventListener('fitbritt:update', listener);
}
export const applyUpdate = () => window.fitbritt?.update();

/** A reminder tapped while the app was already open. */
export function onOpenUrl(listener: (url: string) => void): () => void {
  const sw = navigator.serviceWorker;
  if (!sw) return () => {};
  const on = (e: MessageEvent) => { if (e.data?.type === 'open' && typeof e.data.url === 'string' && e.data.url.startsWith('/')) listener(e.data.url); };
  sw.addEventListener('message', on);
  return () => sw.removeEventListener('message', on);
}
