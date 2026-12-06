import { NO_STORE, asRecord, fail, jsonResponse, readJsonBody } from '@/server/api/http';
import { FAILED_LOGIN_DELAY_MS, allowLoginAttempt } from '@/server/auth/login-rate-limit';
import {
  getAuthConfig,
  getSession,
  login as createSession,
  sessionCookie,
} from '@/server/auth/session';
import type { ApiContext } from '../context';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET /api/auth/session */
export function getSessionRoute({ request }: ApiContext): Response {
  let configured = true;
  try {
    getAuthConfig();
  } catch {
    configured = false;
  }
  return jsonResponse(200, { authenticated: !!getSession(request), configured }, NO_STORE);
}

/** POST /api/auth/logout */
export function logout({ request }: ApiContext): Response {
  return jsonResponse(
    200,
    { ok: true },
    { ...NO_STORE, 'Set-Cookie': sessionCookie(request, '', true) },
  );
}

/** POST /api/auth/login */
export async function login({ request }: ApiContext): Promise<Response> {
  getAuthConfig();
  if (!(await allowLoginAttempt(request)))
    throw fail(429, 'too_many', 'محاولات كتير. جرّب بعد شوية.');
  const body = asRecord(await readJsonBody(request));
  const token = createSession(String(body.username || ''), String(body.password || ''));
  if (!token) {
    await sleep(FAILED_LOGIN_DELAY_MS);
    throw fail(401, 'invalid_credentials', 'اليوزرنيم أو الباسورد غلط');
  }
  return jsonResponse(
    200,
    { ok: true },
    { ...NO_STORE, 'Set-Cookie': sessionCookie(request, token) },
  );
}
