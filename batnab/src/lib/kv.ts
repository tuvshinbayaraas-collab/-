// A small store of its own on this device (IndexedDB «batnab-{name}»: key → value), for what is downloaded once and kept.
// Every call can fail (a private window, no room): the caller goes on without it.

const ask = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

export function kv<V>(name: string) {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opening ??= (async () => {
      const r = indexedDB.open(`batnab-${name}`, 1);
      r.onupgradeneeded = () => void r.result.createObjectStore('kv');
      return ask(r);
    })());
  const store = async (mode: IDBTransactionMode) => (await open()).transaction('kv', mode).objectStore('kv');
  return {
    get: async (k: string) => ask((await store('readonly')).get(k) as IDBRequest<V | undefined>),
    put: async (k: string, v: V) => void (await ask((await store('readwrite')).put(v, k))),
    /** Several at once; undefined takes one out. */
    putAll: async (rows: [string, V | undefined][]) => {
      const s = await store('readwrite');
      await Promise.all(rows.map(([k, v]) => (v === undefined ? ask(s.delete(k)) : ask(s.put(v, k)))));
    },
    drop: async (k: string) => ask((await store('readwrite')).delete(k)),
    clear: async () => ask((await store('readwrite')).clear()),
    keys: async () => (await ask((await store('readonly')).getAllKeys())).map(String),
    all: async () => {
      const s = await store('readonly');
      const [ks, vs] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll() as IDBRequest<V[]>)]);
      return new Map(ks.map((k, i) => [String(k), vs[i]]));
    },
  };
}
