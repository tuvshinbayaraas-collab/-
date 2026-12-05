// The words of the English notes kept on this device (IndexedDB), each note under its version: a note whose words
// haven't changed since isn't downloaded again, so a big word bank opens fast and the database's monthly download
// allowance lasts. Nothing here is the record: the database is; where the device can't keep it, words just come down.
import type {Word} from './englishQuiz';

export interface CachedNote {
  v: string;
  words: Word[];
}

const NAME = 'batnab-english';
const STORE = 'notes';
let opening: Promise<IDBDatabase | null> | null = null;

function open() {
  opening ??= new Promise((resolve) => {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        try {
          const r = f(db.transaction(STORE, mode).objectStore(STORE));
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

/** A note's words as kept here (null: not kept, or the device keeps nothing). */
export const readNote = (key: string) => run<CachedNote | undefined>('readonly', (s) => s.get(key)).then((x) => (x && typeof x.v === 'string' && Array.isArray(x.words) ? x : null));
/** A note's words kept here (quietly not, where the device can't). */
export const keepNote = (key: string, note: CachedNote) => run('readwrite', (s) => s.put(note, key)).then(() => undefined);
/** Notes under `prefix` that are no longer there let go. */
export async function pruneNotes(prefix: string, keep: Set<string>) {
  const keys = (await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) ?? [];
  for (const k of keys) if (typeof k === 'string' && k.startsWith(prefix) && !keep.has(k)) await run('readwrite', (s) => s.delete(k));
}
