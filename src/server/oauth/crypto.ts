import crypto from 'node:crypto';
import { getAuthConfig } from '@/server/auth/session';

/* Small signed tokens for the OAuth flow (client ids and authorization codes).
   The HMAC key is the same SESSION_SECRET the admin session uses, so no new env var is needed. */

/** A signed value is `base64url(json).base64url(hmac-sha256)`. */
export function signPayload(payload: object): string {
  const { secret } = getAuthConfig();
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return body + '.' + signature;
}

/** Returns the payload only when the signature is valid; `null` for anything else. */
export function verifyPayload<T>(token: string | null | undefined): T | null {
  if (!token || token.length > 8192 || token.indexOf('.') < 1) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  let secret: string;
  try {
    secret = getAuthConfig().secret;
  } catch {
    return null;
  }
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString()) as T;
  } catch {
    return null;
  }
}

export const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

/** PKCE's S256 transform: base64url(SHA-256(verifier)). */
export const sha256Base64Url = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('base64url');

/** A URL-safe random string, used for authorization codes. */
export const randomToken = (bytes = 32): string => crypto.randomBytes(bytes).toString('base64url');
