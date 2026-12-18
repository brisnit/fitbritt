/**
 * Encryption for the private backup, done on the device before anything is sent.
 *
 * A random 256-bit AES-GCM key encrypts the data. That key is itself encrypted ("wrapped") with a key made
 * from the person's passphrase (PBKDF2-SHA-256, 600,000 rounds, random salt). The server only ever holds
 * ciphertext, the wrapped key, the salt and the IVs, so without the passphrase nobody can read it, the
 * database owner included. Each backup is also bound to its account, so it can't be swapped into another.
 */

export interface VaultHeader { salt: string; wrappedKey: string; keyIv: string }
export interface Sealed { iv: string; ciphertext: string }

const ROUNDS = 600_000;
export const MIN_PASSPHRASE = 10;

const subtle = () => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('This device can’t encrypt a backup yet. Use FitBritt in Safari or Chrome for now.');
  return s;
};
export const vaultSupported = () => !!globalThis.crypto?.subtle;

const random = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
const bytes = (text: string) => new TextEncoder().encode(text);

async function passphraseKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, rounds: number): Promise<CryptoKey> {
  const material = await subtle().importKey('raw', bytes(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
}

export function checkPassphrase(passphrase: string): string | null {
  if (passphrase.trim().length < MIN_PASSPHRASE) return `Use at least ${MIN_PASSPHRASE} characters. A short sentence works well.`;
  return null;
}

/** A new vault. The returned key can't be exported, so even code on this page can't read it back out. */
export async function createVault(passphrase: string, rounds = ROUNDS): Promise<{ header: VaultHeader; key: CryptoKey }> {
  const problem = checkPassphrase(passphrase);
  if (problem) throw new Error(problem);
  const salt = random(16); const keyIv = random(12);
  const dataKey = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const wrapped = await subtle().wrapKey('raw', dataKey, await passphraseKey(passphrase, salt, rounds), { name: 'AES-GCM', iv: keyIv });
  const header = { salt: toBase64(salt), wrappedKey: toBase64(new Uint8Array(wrapped)), keyIv: toBase64(keyIv) };
  return { header, key: await openVault(passphrase, header, rounds) };
}

export async function openVault(passphrase: string, header: VaultHeader, rounds = ROUNDS): Promise<CryptoKey> {
  try {
    return await subtle().unwrapKey('raw', fromBase64(header.wrappedKey), await passphraseKey(passphrase, fromBase64(header.salt), rounds),
      { name: 'AES-GCM', iv: fromBase64(header.keyIv) }, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } catch {
    throw new Error('That passphrase doesn’t open this backup. Check it and try again.');
  }
}

async function squeeze(data: Uint8Array<ArrayBuffer>, way: 'compress' | 'decompress'): Promise<Uint8Array<ArrayBuffer>> {
  const Stream = way === 'compress' ? globalThis.CompressionStream : globalThis.DecompressionStream;
  const stream = new Blob([data]).stream().pipeThrough(new Stream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const canSqueeze = () => typeof globalThis.CompressionStream === 'function' && typeof globalThis.DecompressionStream === 'function';

/** `account` is the user id. It's mixed into the encryption, so a backup only opens for its own account. */
export async function seal(key: CryptoKey, text: string, account: string): Promise<Sealed> {
  const iv = random(12);
  const zipped = canSqueeze();
  const plain = zipped ? await squeeze(bytes(text), 'compress') : bytes(text);
  const out = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: bytes(account) }, key, plain);
  return { iv: toBase64(iv), ciphertext: `${zipped ? 'g1' : 'p1'}.${toBase64(new Uint8Array(out))}` };
}

export async function unseal(key: CryptoKey, sealed: Sealed, account: string): Promise<string> {
  const [format, body] = sealed.ciphertext.split('.', 2);
  if ((format !== 'g1' && format !== 'p1') || !body) throw new Error('This backup is damaged, so nothing was changed.');
  let plain: Uint8Array<ArrayBuffer>;
  try {
    plain = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromBase64(sealed.iv), additionalData: bytes(account) }, key, fromBase64(body)));
  } catch {
    throw new Error('This backup couldn’t be opened on this device. Nothing was changed.');
  }
  if (format === 'g1') {
    if (!canSqueeze()) throw new Error('Update your browser to open this backup.');
    plain = await squeeze(plain, 'decompress');
  }
  return new TextDecoder().decode(plain);
}
