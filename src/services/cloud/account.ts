import type { User } from '@supabase/supabase-js';
import { WEB } from '../platform';
import { cloud } from './client';
import { forgetAccount, linkAccount } from './keys';

export interface Account { id: string; email: string }
export interface CloudProfile { displayName: string; photoPath: string | null }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validEmail = (email: string) => EMAIL.test(email.trim());

const toAccount = (user: User | null | undefined): Account | null => (user ? { id: user.id, email: user.email ?? '' } : null);

/** Plain words for what went wrong. Nothing technical, and never the server's own text about other people. */
function plain(error: { message?: string; status?: number; code?: string } | null, fallback: string): Error {
  const text = (error?.message ?? '').toLowerCase();
  if (error?.status === 429 || text.includes('rate limit') || text.includes('security purposes')) return new Error('Too many codes in a short time. Wait a minute, then try again.');
  if (text.includes('fetch') || text.includes('network')) return new Error('FitBritt couldn’t reach your account. Check your connection and try again.');
  if (text.includes('expired') || text.includes('invalid') || error?.code === 'otp_expired') return new Error('That code didn’t work. Check it, or ask for a new one.');
  return new Error(fallback);
}

export async function currentAccount(): Promise<Account | null> {
  const { data } = await cloud().auth.getSession();
  return toAccount(data.session?.user);
}

export function onAccountChange(listener: (account: Account | null) => void): () => void {
  const { data } = cloud().auth.onAuthStateChange((_event, session) => listener(toAccount(session?.user)));
  return () => data.subscription.unsubscribe();
}

/** Emails a six-digit code. A new email address gets a new account. */
export async function sendCode(email: string): Promise<void> {
  if (!validEmail(email)) throw new Error('Check that email address.');
  const { error } = await cloud().auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw plain(error, 'The code couldn’t be sent. Try again in a minute.');
}

export async function verifyCode(email: string, code: string): Promise<Account> {
  const token = code.replace(/\D/g, '');
  if (token.length !== 6) throw new Error('The code is six digits.');
  const { data, error } = await cloud().auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' });
  if (error || !data.user) throw plain(error, 'That code didn’t work. Check it, or ask for a new one.');
  return toAccount(data.user)!;
}

/** Signs out of the account here only. The data on this device stays, and so does its link to the account. */
export async function signOut(): Promise<void> {
  await cloud().auth.signOut({ scope: 'local' });
  await forgetAccount();
}

export async function loadProfile(id: string): Promise<CloudProfile | null> {
  const { data, error } = await cloud().from('profiles').select('display_name, photo_path').eq('id', id).maybeSingle();
  if (error) throw plain(error, 'Your profile couldn’t be loaded.');
  return data ? { displayName: data.display_name as string, photoPath: data.photo_path as string | null } : null;
}

export function checkName(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Add the name your partner will see.';
  if (n.length > 40) return 'Keep it to 40 characters.';
  return null;
}

export async function saveProfile(id: string, profile: Partial<CloudProfile>): Promise<void> {
  const row: Record<string, unknown> = { id };
  if (profile.displayName !== undefined) {
    const problem = checkName(profile.displayName);
    if (problem) throw new Error(problem);
    row.display_name = profile.displayName.trim();
  }
  if (profile.photoPath !== undefined) row.photo_path = profile.photoPath;
  // A new profile needs its name. After that, changing only the photo is a plain update.
  const { error } = row.display_name === undefined
    ? await cloud().from('profiles').update(row).eq('id', id)
    : await cloud().from('profiles').upsert(row);
  if (error) throw plain(error, 'Your profile couldn’t be saved.');
}

/** Profile photos live in a private folder of their own. Each upload gets a new name, so no device shows an old one. */
export async function setPhoto(id: string, photo: Blob | null, previous: string | null): Promise<string | null> {
  const bucket = cloud().storage.from('avatars');
  let path: string | null = null;
  if (photo) {
    path = `${id}/photo-${Date.now().toString(36)}.jpg`;
    const { error } = await bucket.upload(path, photo, { contentType: 'image/jpeg', upsert: false });
    if (error) throw plain(error, 'That photo couldn’t be saved. Try a smaller one.');
  }
  await saveProfile(id, { photoPath: path });
  if (previous && previous !== path) await bucket.remove([previous]).catch(() => undefined);
  return path;
}

const shown = new Map<string, string>();
/** A private photo, fetched with the signed-in account's permission. */
export async function photoUri(path: string): Promise<string | null> {
  if (shown.has(path)) return shown.get(path)!;
  const bucket = cloud().storage.from('avatars');
  let uri: string | null = null;
  if (WEB) {
    const { data } = await bucket.download(path);
    if (data) uri = URL.createObjectURL(data);
  } else {
    const { data } = await bucket.createSignedUrl(path, 3600);
    uri = data?.signedUrl ?? null;
  }
  if (uri) shown.set(path, uri);
  return uri;
}

/** Everything the server holds about this account. The private backup stays encrypted. */
export async function exportAccount(): Promise<unknown> {
  const { data, error } = await cloud().rpc('export_my_data');
  if (error) throw plain(error, 'Your account data couldn’t be downloaded.');
  return data;
}

/** Deletes the account and everything stored with it. FitBritt keeps working on this device without one. */
export async function deleteAccount(id: string): Promise<void> {
  const bucket = cloud().storage.from('avatars');
  const { data: files } = await bucket.list(id);
  if (files?.length) await bucket.remove(files.map((f) => `${id}/${f.name}`));
  const { error } = await cloud().rpc('delete_my_account');
  if (error) throw plain(error, 'Your account couldn’t be deleted. Nothing was removed. Try again.');
  await cloud().auth.signOut({ scope: 'local' }).catch(() => undefined);
  await forgetAccount();
  linkAccount(null);
}

/**
 * Before this device's data is erased: sign out here and unlink, so the empty device can never be synced
 * over the backup as if everything had been deleted on purpose. The backup in the account is untouched.
 */
export async function forgetThisDevice(): Promise<void> {
  try { await cloud().auth.signOut({ scope: 'local' }); } catch { /* already signed out */ }
  await forgetAccount().catch(() => undefined);
  linkAccount(null);
}
