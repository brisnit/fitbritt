import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CLOUD, CLOUD_KEY, CLOUD_URL } from './config';

let client: SupabaseClient | null = null;

/** The browser keeps the sign-in in this site's own storage, so it lasts until signing out. */
export function cloud(): SupabaseClient {
  if (!CLOUD) throw new Error('Accounts aren’t available in this version of FitBritt.');
  client ??= createClient(CLOUD_URL, CLOUD_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'fitbritt.account' },
  });
  return client;
}
