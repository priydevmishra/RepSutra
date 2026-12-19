import { SYNC_BATCH_MAX } from '@repsutra/shared';
import type { SyncResponse, SyncTable } from '@repsutra/shared/schemas';
import { create } from 'zustand';
import { api, OfflineError } from './api.ts';
import { getDb, type OutboxOp } from './db.ts';
import { uuid } from './ids.ts';

interface SyncState {
  pending: number;
  /** Pending ops, so screens can show unsynced logs immediately. */
  pendingOps: OutboxOp[];
  rejected: number;
  lastSyncAt: number | null;
}
export const useSync = create<SyncState>(() => ({
  pending: 0,
  pendingOps: [],
  rejected: 0,
  lastSyncAt: null,
}));

async function refreshCounts() {
  const db = await getDb();
  const [pendingOps, rejected] = await Promise.all([
    db.outbox.where('status').equals('pending').sortBy('createdAt'),
    db.outbox.where('status').equals('rejected').count(),
  ]);
  useSync.setState({ pending: pendingOps.length, pendingOps, rejected });
}

let lastCreated = 0;
/** Strictly increasing timestamp so ops replay in the order they were made (sessions before their sets). */
const nextCreatedAt = () => (lastCreated = Math.max(Date.now(), lastCreated + 0.001));

/** Write locally first, then try to send. */
export async function enqueue(
  table: SyncTable,
  op: 'upsert' | 'delete',
  row: Record<string, unknown>,
): Promise<void> {
  const entry: OutboxOp = {
    opId: uuid(),
    table,
    op,
    row,
    createdAt: nextCreatedAt(),
    status: 'pending',
  };
  await (await getDb()).outbox.add(entry);
  await refreshCounts();
  void drain();
}

type Sender = (ops: OutboxOp[]) => Promise<SyncResponse>;
const defaultSender: Sender = (ops) =>
  api<SyncResponse>('/sync', {
    method: 'POST',
    body: { ops: ops.map(({ opId, table, op, row }) => ({ opId, table, op, row })) },
  });

let running: Promise<void> | null = null;
const syncedListeners = new Set<() => void>();
/** Called after ops reached the server, so cached reads can be refetched. */
export const onSynced = (l: () => void) => (
  syncedListeners.add(l),
  () => syncedListeners.delete(l)
);

/** Send pending ops in order, ≤ 100 per request. Applied ops are removed, rejected ops are kept for review. */
export function drain(send: Sender = defaultSender): Promise<void> {
  if (running) return running;
  running = (async () => {
    const db = await getDb();
    let synced = false;
    try {
      for (;;) {
        const batch = await db.outbox.where('status').equals('pending').sortBy('createdAt');
        const ops = batch.slice(0, SYNC_BATCH_MAX);
        if (!ops.length) break;
        let res: SyncResponse;
        try {
          res = await send(ops);
        } catch (e) {
          if (e instanceof OfflineError) break;
          throw e;
        }
        const rejected = new Map(res.rejected.map((r) => [r.opId ?? ops[r.index]?.opId, r.reason]));
        await db.transaction('rw', db.outbox, async () => {
          for (const op of ops) {
            const reason = rejected.get(op.opId);
            if (reason !== undefined)
              await db.outbox.update(op.opId, { status: 'rejected', reason });
            else await db.outbox.delete(op.opId);
          }
        });
        useSync.setState({ lastSyncAt: Date.now() });
        synced = true;
      }
    } catch (e) {
      console.warn('sync failed', e);
    } finally {
      running = null;
      await refreshCounts();
      if (synced) for (const l of syncedListeners) l();
    }
  })();
  return running;
}

export async function retryRejected(): Promise<void> {
  await (
    await getDb()
  ).outbox
    .where('status')
    .equals('rejected')
    .modify({ status: 'pending', reason: undefined });
  await refreshCounts();
  await drain();
}

export async function discardRejected(): Promise<void> {
  await (await getDb()).outbox.where('status').equals('rejected').delete();
  await refreshCounts();
}

let started = false;
/** Drain on start, when back online, on app resume, and every 60 s while ops are pending. */
export function startSync(onResume: (cb: () => void) => void): void {
  if (started) return;
  started = true;
  void refreshCounts().then(() => drain());
  window.addEventListener('online', () => void drain());
  onResume(() => void drain());
  setInterval(() => {
    if (useSync.getState().pending > 0) void drain();
  }, 60_000);
}
