import { describe, expect, it } from 'vitest';
import { applyOps } from './localBackend';
import { SERVER_TS } from './backend';

describe('local backend op application', () => {
  it('sets, merges, updates and deletes documents', () => {
    const store: Record<string, Record<string, Record<string, unknown>>> = {};
    const touched = applyOps(
      store,
      [
        { kind: 'set', col: 'expenses', id: 'a', data: { amount: 10, title: 'Tea', createdAt: SERVER_TS } },
        { kind: 'set', col: 'settings', id: 'profile', data: { currency: 'INR', monthStartDay: 1 } },
      ],
      1000,
    );
    expect([...touched].sort()).toEqual(['expenses', 'settings']);
    expect(store.expenses.a).toEqual({ amount: 10, title: 'Tea', createdAt: 1000 });

    applyOps(store, [{ kind: 'set', col: 'settings', id: 'profile', data: { currency: 'USD' }, merge: true }], 2000);
    expect(store.settings.profile).toEqual({ currency: 'USD', monthStartDay: 1 });

    applyOps(store, [{ kind: 'update', col: 'expenses', id: 'a', data: { amount: 12, updatedAt: SERVER_TS } }], 3000);
    expect(store.expenses.a).toMatchObject({ amount: 12, title: 'Tea', updatedAt: 3000 });

    applyOps(store, [{ kind: 'delete', col: 'expenses', id: 'a' }], 4000);
    expect(store.expenses.a).toBeUndefined();
  });

  it('writing the same deterministic id twice does not duplicate', () => {
    const store: Record<string, Record<string, Record<string, unknown>>> = {};
    const op = { kind: 'set' as const, col: 'expenses', id: 'rule1_2024-03-01', data: { amount: 100 } };
    applyOps(store, [op], 1);
    applyOps(store, [op], 2);
    expect(Object.keys(store.expenses)).toHaveLength(1);
  });

  it('rejects updates to missing documents', () => {
    expect(() => applyOps({}, [{ kind: 'update', col: 'expenses', id: 'x', data: {} }], 1)).toThrow();
  });
});
