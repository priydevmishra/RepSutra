import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { AppEnv, Deps, Env } from '../env.ts';
import { AppError } from '../lib/errors.ts';

const jwksCache = new Map<string, JWTVerifyGetKey>();

/** Verify a Supabase access token: JWKS (asymmetric keys) first, legacy HS256 secret as fallback. */
export async function verifySupabaseToken(token: string, env: Env): Promise<{ sub: string }> {
  const issuer = `${env.SUPABASE_URL}/auth/v1`;
  const { alg } = decodeProtectedHeader(token);
  let payload;
  if (alg === 'HS256') {
    if (!env.SUPABASE_JWT_SECRET) throw new Error('HS256 token but no SUPABASE_JWT_SECRET');
    ({ payload } = await jwtVerify(token, new TextEncoder().encode(env.SUPABASE_JWT_SECRET), {
      issuer,
      audience: 'authenticated',
    }));
  } else {
    let jwks = jwksCache.get(issuer);
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), {
        cacheMaxAge: 10 * 60_000,
      });
      jwksCache.set(issuer, jwks);
    }
    ({ payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' }));
  }
  if (!payload.sub) throw new Error('Token has no subject');
  return { sub: payload.sub };
}

export const auth = (deps: Deps) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new AppError(401, 'unauthorized', 'Missing bearer token');
    try {
      const { sub } = await deps.verifyToken(token, c.env);
      c.set('userId', sub);
    } catch {
      throw new AppError(401, 'unauthorized', 'Invalid or expired token');
    }
    c.set('db', deps.userDb(token, c.env));
    await next();
  });
