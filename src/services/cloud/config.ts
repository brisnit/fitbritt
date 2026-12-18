/**
 * Accounts exist only in builds given a Supabase address and its public key. The production build has
 * neither, so it behaves exactly as before: no sign-in, nothing uploaded. Only the public "publishable"
 * key ever ships in the app; the database's secret keys never leave the Supabase dashboard.
 */
export const CLOUD_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const CLOUD_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const CLOUD = !!(CLOUD_URL && CLOUD_KEY);
/** The preview build is for trying things out with sample data. */
export const PREVIEW = process.env.EXPO_PUBLIC_FITBRITT_ENV === 'preview';
