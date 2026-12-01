import { randomId, SERVER_TS, type Backend, type DocData, type DocSnap, type Op } from './backend';

type Store = Record<string, Record<string, DocData>>;

export const LOCAL_STORAGE_KEY = 'spendly.local.v1';

export const LOCAL_USER = {
  uid: 'local',
  displayName: null,
  email: null,
  photoURL: null,
};

/** Pure op application, exported for tests. Returns the set of touched collections. */
export function applyOps(store: Store, ops: Op[], now: number): Set<string> {
  const touched = new Set<string>();
  for (const op of ops) {
    const col = (store[op.col] ??= {});
    touched.add(op.col);
    if (op.kind === 'delete') {
      delete col[op.id];
      continue;
    }
    const data: DocData = {};
    for (const [k, v] of Object.entries(op.data)) data[k] = v === SERVER_TS ? now : v;
    if (op.kind === 'update') {
      if (!col[op.id]) throw new Error(`No document to update: ${op.col}/${op.id}`);
      col[op.id] = { ...col[op.id], ...data };
    } else {
      col[op.id] = op.merge && col[op.id] ? { ...col[op.id], ...data } : data;
    }
  }
  return touched;
}

/** Data stored only in this browser's localStorage. Other open tabs stay in sync via the storage event. */
export function localBackend(key = LOCAL_STORAGE_KEY): Backend {
  const load = (): Store => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}') as Store;
    } catch {
      return {};
    }
  };
  let store = load();
  const listeners = new Map<string, Set<(docs: DocSnap[], fromServer: boolean) => void>>();

  const snapshot = (col: string): DocSnap[] => Object.entries(store[col] ?? {}).map(([id, data]) => ({ id, data: { ...data } }));
  const notify = (cols: Iterable<string>) => {
    for (const c of cols) listeners.get(c)?.forEach((cb) => cb(snapshot(c), true));
  };

  window.addEventListener('storage', (e) => {
    if (e.key !== key) return;
    store = load();
    notify(listeners.keys());
  });

  return {
    isLocal: true,
    newId: () => randomId(),
    watch(col, cb) {
      let set = listeners.get(col);
      if (!set) listeners.set(col, (set = new Set()));
      set.add(cb);
      queueMicrotask(() => set!.has(cb) && cb(snapshot(col), true));
      return () => set!.delete(cb);
    },
    async commit(ops) {
      const next: Store = JSON.parse(JSON.stringify(store));
      const touched = applyOps(next, ops, Date.now());
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        throw new Error('Browser storage is full. Export your data as CSV and remove old expenses.');
      }
      store = next;
      notify(touched);
    },
  };
}
