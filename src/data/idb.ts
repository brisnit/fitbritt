/** The connection went away, which iPhones do to web apps in the background. Trying again opens a new one. */
export class ConnectionLost extends Error {}
export class StorageUnavailable extends Error {}

export interface IdbOptions { factory?: IDBFactory; timeoutMs?: number }

const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

export const result = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error('The browser couldn’t read its storage.'));
});

/** One IndexedDB database that reopens itself. Object stores never change, so there's no upgrade to get stuck on. */
export class Idb {
  private opening: Promise<IDBDatabase> | null = null;
  private timeoutMs: number;

  constructor(readonly name: string, private stores: string[], private options: IdbOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? 4000;
  }

  private attempt(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const factory = this.options.factory ?? globalThis.indexedDB;
      if (!factory) { reject(new StorageUnavailable('This browser won’t let FitBritt save anything.')); return; }
      let late = false;
      // Safari can leave an open request hanging for good after a cold start. A second request wakes it up.
      const timer = setTimeout(() => { late = true; reject(new ConnectionLost('The browser’s storage didn’t answer.')); }, this.timeoutMs);
      const request = factory.open(this.name, 1);
      request.onupgradeneeded = () => {
        for (const s of this.stores) if (!request.result.objectStoreNames.contains(s)) request.result.createObjectStore(s);
      };
      request.onerror = () => { clearTimeout(timer); reject(request.error ?? new Error('The browser’s storage didn’t open.')); };
      request.onsuccess = () => {
        clearTimeout(timer);
        const db = request.result;
        if (late) { db.close(); return; }
        db.onversionchange = () => { db.close(); this.drop(); };
        db.onclose = () => this.drop();
        resolve(db);
      };
    });
  }

  private drop() { this.opening = null; }

  private open(): Promise<IDBDatabase> {
    this.opening ??= (async () => {
      for (let n = 1; ; n++) {
        try { return await this.attempt(); } catch (e) {
          if (e instanceof StorageUnavailable) throw e;
          // Three tries are enough. Saying so beats making the person wait longer.
          if (n === 3) throw e instanceof ConnectionLost ? new StorageUnavailable('The browser’s storage didn’t answer. Close FitBritt completely, then open it again.') : e;
          await wait(150 * n);
        }
      }
    })().catch((e) => { this.drop(); throw e; });
    return this.opening;
  }

  /**
   * One transaction. Resolves once it's committed, and rejects with nothing changed. `body` may only await
   * requests made on this transaction. Throws ConnectionLost when it can't tell whether the commit landed.
   */
  async run<T>(stores: string[], mode: IDBTransactionMode, body: (store: (name: string) => IDBObjectStore) => Promise<T>): Promise<T> {
    const db = await this.open();
    let tx: IDBTransaction;
    // "strict" waits until the data is on disk, where browsers support it.
    try { tx = db.transaction(stores, mode, { durability: 'strict' }); } catch { this.drop(); throw new ConnectionLost('The browser closed its storage.'); }
    const lost = () => { this.drop(); try { db.close(); } catch { /* already closed */ } return new ConnectionLost('The browser’s storage stopped answering.'); };
    return new Promise<T>((resolve, reject) => {
      let value: T;
      let failure: unknown = null;
      const timer = setTimeout(() => reject(lost()), this.timeoutMs * 2);
      const done = (act: () => void) => { clearTimeout(timer); act(); };
      tx.oncomplete = () => done(() => resolve(value));
      tx.onabort = () => done(() => {
        const error = failure ?? tx.error;
        const name = (error as { name?: string } | null)?.name;
        reject(!error || name === 'UnknownError' || name === 'InvalidStateError' || (name === 'AbortError' && !failure) ? lost() : error);
      });
      body((name) => tx.objectStore(name)).then((v) => { value = v; }, (e) => {
        failure = tx.error ?? e;
        try { tx.abort(); } catch { done(() => reject(lost())); }
      });
    });
  }

  /** For reads, and for writes that are safe to repeat. */
  async retry<T>(stores: string[], mode: IDBTransactionMode, body: (store: (name: string) => IDBObjectStore) => Promise<T>): Promise<T> {
    try { return await this.run(stores, mode, body); } catch (e) {
      if (!(e instanceof ConnectionLost)) throw e;
      return this.run(stores, mode, body);
    }
  }

  /** Empties every store. Deleting the database instead can hang while another tab has it open. */
  clear(): Promise<void> {
    return this.retry(this.stores, 'readwrite', async (store) => { for (const s of this.stores) store(s).clear(); });
  }

  async close(): Promise<void> {
    const db = await this.opening?.catch(() => null);
    this.drop();
    db?.close();
  }
}
