import type Dexie from 'dexie';
import type { EntityTable } from 'dexie';
import type { SyncTable } from '@repsutra/shared/schemas';

export interface OutboxOp {
  opId: string;
  table: SyncTable;
  op: 'upsert' | 'delete';
  row: Record<string, unknown>;
  createdAt: number;
  status: 'pending' | 'rejected';
  reason?: string;
}

export interface CacheEntry {
  key: string;
  value: unknown;
  at: number;
}

export interface LastSets {
  exerciseId: string;
  sets: { setNo: number; reps: number; weightKg: number }[];
  at: number;
}

export interface Best {
  exerciseId: string;
  weightKg: number;
}

export interface MediaEntry {
  url: string;
  blob: Blob;
  at: number;
}

export type DB = Dexie & {
  outbox: EntityTable<OutboxOp, 'opId'>;
  cache: EntityTable<CacheEntry, 'key'>;
  last_sets: EntityTable<LastSets, 'exerciseId'>;
  bests: EntityTable<Best, 'exerciseId'>;
  active_session: EntityTable<{ id: string; state: unknown }, 'id'>;
  media: EntityTable<MediaEntry, 'url'>;
};

let instance: Promise<DB> | null = null;

/**
 * Local IndexedDB store, loaded lazily (Dexie is not needed for first paint).
 * `cache` holds API responses (today, plan, exercises, …) keyed by name for offline use.
 */
export function getDb(): Promise<DB> {
  instance ??= import('dexie').then(({ default: DexieCtor }) => {
    const db = new DexieCtor('repsutra') as DB;
    db.version(1).stores({
      outbox: 'opId, status, createdAt',
      cache: 'key',
      last_sets: 'exerciseId',
      bests: 'exerciseId',
      active_session: 'id',
      media: 'url, at',
    });
    return db;
  });
  return instance;
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  return ((await (await getDb()).cache.get(key))?.value as T | undefined) ?? undefined;
}

export async function cacheSet(key: string, value: unknown): Promise<void> {
  await (await getDb()).cache.put({ key, value, at: Date.now() });
}
