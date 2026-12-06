import { fail } from '@/server/api/http';
import { getSession } from './session';

const ADMIN_HEADER = 'x-hub-admin';

/** Throws 401 without a session; mutations also need the CSRF header and a same-origin Origin. */
export function requireAdmin(request: Request) {
  const session = getSession(request);
  if (!session) throw fail(401, 'unauthorized', 'Login required');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (request.headers.get(ADMIN_HEADER) !== '1') throw fail(403, 'csrf', 'Missing admin header');
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host && new URL(origin).host !== host) throw fail(403, 'csrf', 'Bad origin');
  }
  return session;
}
