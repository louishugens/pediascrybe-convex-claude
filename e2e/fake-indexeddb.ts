// The small part of IndexedDB that lib/drafts/device-db.ts uses, in memory.
type Req = { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void };
type Store = { keyPath?: string; rows: Map<string, unknown> };

export function createFakeIndexedDb() {
  const databases = new Map<string, Map<string, Store>>();
  const later = (fn: () => void) => setTimeout(fn, 0);

  const respond = (work: () => unknown) => {
    const req: Req = {};
    later(() => {
      req.result = work();
      req.onsuccess?.();
    });
    return req;
  };

  const connection = (stores: Map<string, Store>) => ({
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string, options?: { keyPath?: string }) =>
      void stores.set(name, { keyPath: options?.keyPath, rows: new Map() }),
    close: () => {},
    transaction: (name: string) => {
      const store = stores.get(name)!;
      const tx: { oncomplete?: () => void; objectStore: () => unknown } = { objectStore: () => api };
      let open = 0;
      const run = (work: () => unknown) => {
        open += 1;
        const req = respond(work);
        // The transaction ends when no request follows the last one
        later(() => later(() => {
          open -= 1;
          if (open === 0) tx.oncomplete?.();
        }));
        return req;
      };
      const api = {
        get: (key: string) => run(() => store.rows.get(key)),
        getAll: () => run(() => [...store.rows.values()]),
        delete: (key: string) => run(() => void store.rows.delete(key)),
        put: (value: Record<string, unknown>, key?: string) =>
          run(() => void store.rows.set(key ?? String(value[store.keyPath!]), value)),
      };
      return tx;
    },
  });

  return {
    /** What is on the disk, for the assertions. */
    rows: (db: string, store: string) => [...(databases.get(db)?.get(store)?.rows.values() ?? [])],
    has: (db: string) => databases.has(db),
    open: (name: string) => {
      const req: Req = {};
      later(() => {
        const isNew = !databases.has(name);
        const stores = databases.get(name) ?? new Map<string, Store>();
        databases.set(name, stores);
        req.result = connection(stores);
        if (isNew) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
    deleteDatabase: (name: string) => respond(() => void databases.delete(name)),
  };
}
