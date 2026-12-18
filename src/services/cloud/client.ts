import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { CLOUD, CLOUD_KEY, CLOUD_URL } from './config';

let client: SupabaseClient | null = null;

/** On a phone the sign-in is kept in the app's own SQLite storage, and refreshes only while the app is open. */
export function cloud(): SupabaseClient {
  if (!CLOUD) throw new Error('Accounts aren’t available in this version of FitBritt.');
  if (!client) {
    const made = createClient(CLOUD_URL, CLOUD_KEY, {
      auth: { storage: localStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'fitbritt.account' },
    });
    AppState.addEventListener('change', (state) => { if (state === 'active') void made.auth.startAutoRefresh(); else void made.auth.stopAutoRefresh(); });
    client = made;
  }
  return client;
}
