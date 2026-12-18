import * as SecureStore from 'expo-secure-store';
import type { TableRows } from '../../data/merge';

/** The phone apps don't have the encryption the backup needs yet, so sync is web-only for now. */
export interface SyncState { rev: number; base: TableRows; at: string }
export const keysSupported = () => false;
export const getKey = async (_user: string): Promise<CryptoKey | null> => null;
export const setKey = async (_user: string, _key: CryptoKey): Promise<void> => undefined;
export const getSync = async (_user: string): Promise<SyncState | null> => null;
export const setSync = async (_user: string, _state: SyncState): Promise<void> => undefined;
export const forgetAccount = async (): Promise<void> => undefined;

const LINK = 'fitbritt.account-link';
let link: string | null = null;
void SecureStore.getItemAsync(LINK).then((v) => { link = v; }, () => undefined);
export const linkedAccount = () => link;
export const linkAccount = (user: string | null) => {
  link = user;
  void (user ? SecureStore.setItemAsync(LINK, user) : SecureStore.deleteItemAsync(LINK)).catch(() => undefined);
};
