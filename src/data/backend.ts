/**
 * Storage backend used by DataProvider. Two implementations:
 *  - firestoreBackend: Cloud Firestore under /users/{uid}/... (sync + offline cache)
 *  - localBackend: browser localStorage only (no account, no sync)
 */

/** Placeholder replaced by the backend with a server/local timestamp. */
export const SERVER_TS = Object.freeze({ __serverTimestamp: true });

export type DocData = Record<string, unknown>;

export type Op =
  | { kind: 'set'; col: string; id: string; data: DocData; merge?: boolean }
  | { kind: 'update'; col: string; id: string; data: DocData }
  | { kind: 'delete'; col: string; id: string };

export interface DocSnap {
  id: string;
  data: DocData;
}

export interface Backend {
  /** True when data lives only in this browser. */
  isLocal: boolean;
  newId(col: string): string;
  /** Subscribe to a collection. `fromServer` is false while showing possibly stale cached data. */
  watch(col: string, cb: (docs: DocSnap[], fromServer: boolean) => void, onError: (e: unknown) => void): () => void;
  commit(ops: Op[]): Promise<void>;
}

export interface AppUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export function randomId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
