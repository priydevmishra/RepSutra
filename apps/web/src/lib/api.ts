import { accessToken } from './supabase.ts';
import { env } from './env.ts';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Thrown when the request never reached the server. */
export class OfflineError extends Error {
  constructor() {
    super('You are offline');
  }
}

/** Thrown when the server took too long to answer. Treated like being offline (kept queued). */
export class TimeoutError extends OfflineError {
  constructor() {
    super();
    this.message = 'The server took too long to answer. Check your connection and try again.';
  }
}

const REQUEST_TIMEOUT_MS = 30_000;

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const token = await accessToken();
  // A request on a bad mobile connection can hang for minutes; fail it so the UI can recover.
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal =
    init.signal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([init.signal, timeout])
      : (init.signal ?? timeout);
  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}/v1${path}`, {
      method: init.method ?? 'GET',
      signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (e) {
    if (timeout.aborted && !init.signal?.aborted) throw new TimeoutError();
    if ((e as Error).name === 'AbortError') throw e;
    throw new OfflineError();
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => null)) as {
    error?: { code: string; message: string };
  } | null;
  if (!res.ok)
    throw new ApiError(
      res.status,
      json?.error?.code ?? 'error',
      json?.error?.message ?? res.statusText,
    );
  return json as T;
}
