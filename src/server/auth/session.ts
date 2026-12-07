import crypto from 'node:crypto';
import { fail, parseCookies } from '@/server/api/http';
import { env } from '@/server/config/env';

/* Username + password from env. Session = HMAC-signed HttpOnly cookie. No email login. */

export const COOKIE_NAME = 'hub_admin';
const SESSION_TTL_HOURS = 12;
const SESSION_MAX_AGE_SECONDS = SESSION_TTL_HOURS * 3600;
const MIN_SECRET_LENGTH = 16;

interface AuthConfig {
  username: string;
  password: string;
  secret: string;
}

/** Reads the admin credentials; throws a 503 when they are not configured. */
export function getAuthConfig(): AuthConfig {
  const username = env.adminUsername;
  const password = env.adminPassword;
  const secret = env.sessionSecret;
  if (!username || !password || !secret || secret.length < MIN_SECRET_LENGTH) {
    throw fail(
      503,
      'not_configured',
      'ADMIN_USERNAME, ADMIN_PASSWORD and SESSION_SECRET (16+ chars) must be set in the environment',
    );
  }
  return { username, password, secret };
}

const digest = (value: string) => crypto.createHash('sha256').update(String(value)).digest();
const sameText = (a: string, b: string) => crypto.timingSafeEqual(digest(a), digest(b));

function sign(payload: object, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', secret).update(body).digest('base64url');
}

function verify(token: string | undefined, secret: string): { u: string; exp: number } | null {
  if (!token || token.indexOf('.') < 1) return null;
  const [body, signature] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

/** Returns a signed session token when the credentials match, otherwise `null`. */
export function login(username: string, password: string): string | null {
  const config = getAuthConfig();
  const ok = sameText(username, config.username) && sameText(password, config.password);
  return ok
    ? sign({ u: config.username, exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000 }, config.secret)
    : null;
}

/** Verifies a raw cookie value. Used by the OAuth consent page, which reads cookies directly. */
export function getSessionFromToken(token: string | undefined) {
  let config: AuthConfig;
  try {
    config = getAuthConfig();
  } catch {
    return null;
  }
  return verify(token, config.secret);
}

/** The current session, or `null` when there is none or auth is not configured. */
export function getSession(request: Request) {
  return getSessionFromToken(parseCookies(request)[COOKIE_NAME]);
}

/** The Set-Cookie header value that starts (or, with `clear`, ends) a session. */
export function sessionCookie(request: Request, token: string, clear = false): string {
  const secure =
    request.headers.get('x-forwarded-proto') === 'https' || env.isVercel ? '; Secure' : '';
  return (
    `${COOKIE_NAME}=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Strict; ` +
    `Max-Age=${clear ? 0 : SESSION_MAX_AGE_SECONDS}${secure}`
  );
}
