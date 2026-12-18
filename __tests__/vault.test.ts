import { webcrypto } from 'node:crypto';
import { checkPassphrase, createVault, fromBase64, openVault, seal, toBase64, unseal } from '@/services/cloud/vault';

// Fewer rounds keep the tests quick. The app uses 600,000.
const ROUNDS = 2_000;

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
});

const DATA = JSON.stringify({ app: 'fitbritt', tables: { weights: [{ id: 'a', kg: 100 }] }, note: 'Fictional test data ✓' });

describe('encrypted backup', () => {
  test('round trip with the right passphrase', async () => {
    const { header, key } = await createVault('correct horse battery', ROUNDS);
    const sealed = await seal(key, DATA, 'user-1');
    expect(sealed.ciphertext).not.toContain('fitbritt');
    const reopened = await openVault('correct horse battery', header, ROUNDS);
    expect(await unseal(reopened, sealed, 'user-1')).toBe(DATA);
  });

  test('the wrong passphrase opens nothing', async () => {
    const { header } = await createVault('correct horse battery', ROUNDS);
    await expect(openVault('correct horse batterY', header, ROUNDS)).rejects.toThrow('passphrase');
  });

  test('a backup only opens for its own account', async () => {
    const { key } = await createVault('correct horse battery', ROUNDS);
    const sealed = await seal(key, DATA, 'user-1');
    await expect(unseal(key, sealed, 'user-2')).rejects.toThrow('couldn’t be opened');
  });

  test('tampering is detected', async () => {
    const { key } = await createVault('correct horse battery', ROUNDS);
    const sealed = await seal(key, DATA, 'user-1');
    const [format, body] = sealed.ciphertext.split('.');
    const raw = fromBase64(body); raw[5] ^= 1;
    await expect(unseal(key, { iv: sealed.iv, ciphertext: `${format}.${toBase64(raw)}` }, 'user-1')).rejects.toThrow();
  });

  test('each save uses a fresh IV and the key cannot be read back out', async () => {
    const { key } = await createVault('correct horse battery', ROUNDS);
    const a = await seal(key, DATA, 'u'); const b = await seal(key, DATA, 'u');
    expect(a.iv).not.toBe(b.iv);
    expect(key.extractable).toBe(false);
  });

  test('short passphrases are refused', async () => {
    expect(checkPassphrase('short')).toMatch(/at least 10/);
    expect(checkPassphrase('a long enough phrase')).toBeNull();
    await expect(createVault('short', ROUNDS)).rejects.toThrow(/at least/);
  });
});
