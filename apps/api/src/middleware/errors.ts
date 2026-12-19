import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../env.ts';
import { AppError } from '../lib/errors.ts';

export const onError: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof AppError)
    return c.json({ error: { code: err.code, message: err.message } }, err.status);
  if (err instanceof HTTPException)
    return c.json({ error: { code: 'http_error', message: err.message } }, err.status);
  console.error(
    JSON.stringify({
      requestId: c.get('requestId'),
      error: String(err),
      stack: (err as Error).stack,
    }),
  );
  return c.json({ error: { code: 'internal', message: 'Something went wrong' } }, 500);
};

export const onNotFound: NotFoundHandler<AppEnv> = (c) =>
  c.json({ error: { code: 'not_found', message: 'Route not found' } }, 404);
