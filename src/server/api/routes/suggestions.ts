import {
  NO_STORE,
  asRecord,
  fail,
  getClientIp,
  jsonResponse,
  readJsonBody,
} from '@/server/api/http';
import * as content from '@/server/content/content-service';
import { cleanFields } from '@/server/content/validate';
import { db } from '@/server/db';
import { collections } from '@/shared/schema';
import type { ApiContext } from '../context';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 3600;
const MIN_TEXT_LENGTH = 5;
const KEEP_LATEST = 1000;
const TRIM_PROBABILITY = 0.05;

/** The fields a visitor may send: the inbox fields, writable, without the admin-only status. */
const publicFields = collections.suggestions.fields
  .map((field) => ({ ...field, readonly: false }))
  .filter((field) => field.key !== 'status');

/** POST /api/suggestions: the improvement-suggestion form. */
export async function postSuggestion({ request }: ApiContext): Promise<Response> {
  const allowed = await db.rateLimit(
    'rl:sug:' + getClientIp(request),
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_SECONDS,
  );
  if (!allowed) throw fail(429, 'too_many', 'اتبعت اقتراحات كتير. جرّب بعد شوية.');
  const body = asRecord(await readJsonBody(request));
  // Honeypot: bots fill the hidden field; pretend it worked.
  if (body.website) return jsonResponse(200, { ok: true }, NO_STORE);

  const values = cleanFields(publicFields, body);
  if (String(values.text).length < MIN_TEXT_LENGTH) {
    throw fail(422, 'validation', 'الاقتراح قصير', { text: 'اكتب كام كلمة على الأقل' });
  }
  await db.put('suggestions', {
    id: content.newId('sug'),
    status: 'new',
    createdAt: content.now(),
    updatedAt: content.now(),
    ...values,
  });
  // Occasionally cap the inbox so spam cannot grow it without limit.
  if (Math.random() < TRIM_PROBABILITY) db.trim('suggestions', KEEP_LATEST).catch(() => {});
  return jsonResponse(201, { ok: true }, NO_STORE);
}
