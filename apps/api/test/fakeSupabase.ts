/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, any>;
type Filter = (r: Row) => boolean;

/**
 * Minimal in-memory stand-in for the PostgREST query builder: enough of select/insert/upsert/
 * update/delete with eq/neq/in/gt/gte/lt/order/limit/single/maybeSingle for route tests.
 * `scope` mimics RLS by hiding rows of other users.
 */
export function fakeSupabase(
  tables: Record<string, Row[]>,
  /** null = service role (sees every row). */
  userId: string | null,
  failOn: (table: string, rows: Row[]) => string | null = () => null,
  rpcs: Record<string, (args: Row) => unknown> = {},
) {
  const visible = (table: string, r: Row) => {
    if (userId === null) return true;
    if (table === 'exercises') return r.user_id == null || r.user_id === userId;
    if ('user_id' in r) return r.user_id === userId;
    return true;
  };

  function from(table: string) {
    tables[table] ??= [];
    const filters: Filter[] = [];
    let mode: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
    let payload: Row[] = [];
    let patch: Row = {};
    let order: { col: string; asc: boolean } | null = null;
    let limit: number | null = null;
    let single: 'one' | 'maybe' | null = null;
    let ignoreDuplicates = false;
    let conflictCols = ['id'];

    const exec = () => {
      const store = tables[table]!;
      if (mode === 'insert' || mode === 'upsert') {
        const err = failOn(table, payload);
        if (err) return { data: null, error: { message: err } };
        const out: Row[] = [];
        for (const p of payload) {
          const idx = store.findIndex((r) =>
            conflictCols.every((c) => p[c] !== undefined && r[c] === p[c]),
          );
          const row = { id: p.id ?? store[idx]?.id ?? crypto.randomUUID(), ...p };
          if (idx >= 0 && mode === 'insert')
            return { data: null, error: { message: 'duplicate key' } };
          if (idx >= 0) {
            if (!ignoreDuplicates) store[idx] = { ...store[idx], ...row };
            if (!ignoreDuplicates) out.push(store[idx]!);
          } else {
            store.push(row);
            out.push(row);
          }
        }
        return finish(out);
      }
      let rows = store.filter((r) => visible(table, r) && filters.every((f) => f(r)));
      if (mode === 'update') {
        rows.forEach((r) => Object.assign(r, patch));
        return finish(rows);
      }
      if (mode === 'delete') {
        tables[table] = store.filter((r) => !rows.includes(r));
        return finish(rows);
      }
      if (order) {
        const { col, asc } = order;
        rows = [...rows].sort(
          (a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (asc ? 1 : -1),
        );
      }
      if (limit !== null) rows = rows.slice(0, limit);
      return finish(rows);
    };

    const finish = (rows: Row[]) => {
      if (single === 'one')
        return rows.length === 1
          ? { data: rows[0], error: null }
          : { data: null, error: { message: `expected 1 row, got ${rows.length}` } };
      if (single === 'maybe') return { data: rows[0] ?? null, error: null };
      return { data: rows, error: null };
    };

    const b: any = {
      select: () => b,
      insert: (r: Row | Row[]) => ((mode = 'insert'), (payload = Array.isArray(r) ? r : [r]), b),
      upsert: (r: Row | Row[], o?: { ignoreDuplicates?: boolean; onConflict?: string }) => (
        (mode = 'upsert'),
        (payload = Array.isArray(r) ? r : [r]),
        (ignoreDuplicates = !!o?.ignoreDuplicates),
        (conflictCols = (o?.onConflict ?? 'id').split(',').map((x) => x.trim())),
        b
      ),
      update: (p: Row) => ((mode = 'update'), (patch = p), b),
      delete: () => ((mode = 'delete'), b),
      eq: (c: string, v: any) => (filters.push((r) => r[c] === v), b),
      neq: (c: string, v: any) => (filters.push((r) => r[c] !== v), b),
      is: (c: string, v: any) => (filters.push((r) => (r[c] ?? null) === v), b),
      lte: (c: string, v: any) => (filters.push((r) => r[c] <= v), b),
      in: (c: string, v: any[]) => (filters.push((r) => v.includes(r[c])), b),
      gt: (c: string, v: any) => (filters.push((r) => r[c] > v), b),
      gte: (c: string, v: any) => (filters.push((r) => r[c] >= v), b),
      lt: (c: string, v: any) => (filters.push((r) => r[c] < v), b),
      order: (col: string, o?: { ascending?: boolean }) => (
        (order = { col, asc: o?.ascending ?? true }),
        b
      ),
      limit: (n: number) => ((limit = n), b),
      single: () => ((single = 'one'), b),
      maybeSingle: () => ((single = 'maybe'), b),
      then: (res: (v: any) => any, rej: (e: any) => any) =>
        Promise.resolve().then(exec).then(res, rej),
    };
    return b;
  }
  const rpc = (name: string, args: Row) => {
    const fn = rpcs[name];
    return Promise.resolve(
      fn ? { data: fn(args), error: null } : { data: null, error: { message: `no rpc ${name}` } },
    );
  };
  return { from, rpc } as unknown as SupabaseClient;
}
