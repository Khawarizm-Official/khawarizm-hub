import { getClientIp } from '@/server/api/http';
import { db } from '@/server/db';

const LOGIN_MAX_ATTEMPTS = 8;
const LOGIN_WINDOW_SECONDS = 900;
/** Pause after a wrong password, to slow down guessing. */
export const FAILED_LOGIN_DELAY_MS = 600;

/** Counts a login attempt; `false` means this IP made too many in the last 15 minutes. */
export function allowLoginAttempt(request: Request): Promise<boolean> {
  return db.rateLimit('rl:login:' + getClientIp(request), LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SECONDS);
}
