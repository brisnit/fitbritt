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
/** Calls back whenever the update state changes. */
export const onUpdateChange = (_listener: () => void): (() => void) => () => {};
export const applyUpdate = (): boolean => false;
/** Where this copy of the web app stands against the live one. The phone apps update through their stores. */
export type UpdateStatus = 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'offline' | 'error' | 'unsupported';
export interface UpdateState { installed: string | null; built: string | null; latest: string | null; status: UpdateStatus; checkedAt: string | null }
export const updateState = (): UpdateState => ({ installed: null, built: null, latest: null, status: 'unsupported', checkedAt: null });
export const checkForUpdates = async (): Promise<UpdateState> => updateState();
/** Tells the web app a workout is under way, so nothing reloads until it's over. */
export const setBusy = (_yes: boolean) => {};
export const onOpenUrl = (_listener: (url: string) => void): (() => void) => () => {};
