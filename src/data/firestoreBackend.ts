import { collection, doc, onSnapshot, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore';
import { SERVER_TS, type Backend, type DocData } from './backend';

function mapTs(data: DocData): DocData {
  const out: DocData = {};
  for (const [k, v] of Object.entries(data)) out[k] = v === SERVER_TS ? serverTimestamp() : v;
  return out;
}

export function firestoreBackend(db: Firestore, uid: string): Backend {
  const col = (name: string) => collection(db, 'users', uid, name);
  const ref = (name: string, id: string) => doc(db, 'users', uid, name, id);

  return {
    isLocal: false,
    newId: (name) => doc(col(name)).id,
    watch(name, cb, onError) {
      return onSnapshot(
        col(name),
        { includeMetadataChanges: name === 'settings' || name === 'recurringRules' },
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, data: d.data({ serverTimestamps: 'estimate' }) })), !snap.metadata.fromCache),
        onError,
      );
    },
    async commit(ops) {
      // Firestore batches are limited to 500 writes.
      const commits: Promise<void>[] = [];
      for (let i = 0; i < ops.length; i += 450) {
        const batch = writeBatch(db);
        for (const op of ops.slice(i, i + 450)) {
          const r = ref(op.col, op.id);
          if (op.kind === 'set') batch.set(r, mapTs(op.data), { merge: !!op.merge });
          else if (op.kind === 'update') batch.update(r, mapTs(op.data));
          else batch.delete(r);
        }
        commits.push(batch.commit());
      }
      await Promise.all(commits);
    },
  };
}
