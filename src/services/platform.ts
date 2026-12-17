/** What the web app needs to know about where it's running. On the phone apps none of it applies. */
export type InstallHelp = 'iphone' | 'prompt' | 'menu' | null;
export const WEB = false;
export const installed = () => true;
/** How to add FitBritt to this device's home screen, or null if it's already there. */
export const installHelp = (): InstallHelp => null;
export const promptInstall = async (): Promise<boolean> => false;
/** Tells the startup screen the app is showing. */
export const started = () => {};
/** Small settings for this browser, like when a note was last put off. */
export const recall = (_key: string): string | null => null;
export const remember = (_key: string, _value: string | null) => {};
export const reloadApp = () => {};
/** Calls back when a new version is downloaded and ready. */
export const onUpdateReady = (_listener: () => void): (() => void) => () => {};
export const applyUpdate = () => {};
export const onOpenUrl = (_listener: (url: string) => void): (() => void) => () => {};
