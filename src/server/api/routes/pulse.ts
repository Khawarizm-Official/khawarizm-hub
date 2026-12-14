import type { ApiContext } from '@/server/api/context';
import {
  ApiError,
  NO_STORE,
  asRecord,
  fail,
  getClientIp,
  jsonResponse,
  readJsonBody,
} from '@/server/api/http';
import { db } from '@/server/db';
import { pulseConfig } from '@/shared/config/pulse';
import { today } from '@/shared/lib/dates';

const VISITOR_ID_PATTERN = /^[a-z0-9]{24}$/;
const SHARE_ID_PATTERN = /^[a-z0-9]{12}$/;
const BOT_PATTERN = /bot\b|crawler|spider|headlesschrome|lighthouse|facebookexternalhit/i;
const PUBLIC_LIVE = { 'Cache-Control': 'public, max-age=0, s-maxage=20' };
const PUBLIC_MINUTE = { 'Cache-Control': 'public, max-age=0, s-maxage=60' };

let warnedUnavailable = false;

function warnUnavailableOnce(): void {
  if (warnedUnavailable) return;
  warnedUnavailable = true;
  console.warn('Pulse storage is unavailable; continuing without pulse data.');
}

function disabledResponse(): Response {
  return jsonResponse(200, { disabled: true }, NO_STORE);
}

function isAvailable(): boolean {
  return pulseConfig.enabled && db.mode !== 'ephemeral';
}

function isBot(request: Request): boolean {
  return BOT_PATTERN.test(request.headers.get('user-agent') || '');
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function preparePost(request: Request): Promise<'ready' | 'bot'> {
  const allowed = await db.rateLimit('rl:pulse:' + getClientIp(request), 600, 3600);
  if (!allowed) throw fail(429, 'rate_limited', 'Too many requests');
  if (isBot(request)) return 'bot';
  if (!isSameOrigin(request)) throw fail(403, 'bad_origin', 'Same-origin request required');
  return 'ready';
}

function visitorId(value: unknown): string {
  if (typeof value !== 'string' || !VISITOR_ID_PATTERN.test(value)) {
    throw fail(422, 'bad_visitor_id', 'Invalid visitor id');
  }
  return value;
}

function shareId(value: unknown): string {
  if (typeof value !== 'string' || !SHARE_ID_PATTERN.test(value)) {
    throw fail(422, 'bad_share_id', 'Invalid share id');
  }
  return value;
}

function opportunityId(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw fail(422, 'bad_opportunity_id', 'Invalid opportunity id');
  }
  return value;
}

async function requirePublishedOpportunity(id: string): Promise<void> {
  const item = await db.get('opportunities', id);
  if (!item || item.published !== true) {
    throw fail(404, 'not_found', 'Opportunity not found');
  }
}

/** POST /api/pulse/visit: assigns a stable anonymous visitor number. */
export async function postPulseVisit({ request }: ApiContext): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const state = await preparePost(request);
  if (state === 'bot') return jsonResponse(200, { ok: true }, NO_STORE);
  const body = asRecord(await readJsonBody(request));
  const vid = visitorId(body.vid);
  try {
    return jsonResponse(200, await db.pulse.visit(vid, today()), NO_STORE);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}

/** POST /api/pulse/event: records one view or share per visitor and opportunity. */
export async function postPulseEvent({ request }: ApiContext): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const state = await preparePost(request);
  if (state === 'bot') return jsonResponse(200, { ok: true }, NO_STORE);
  const body = asRecord(await readJsonBody(request));
  const vid = visitorId(body.vid);
  if (body.type !== 'view' && body.type !== 'share') {
    throw fail(422, 'bad_event_type', 'Invalid event type');
  }
  const id = opportunityId(body.id);
  try {
    await requirePublishedOpportunity(id);
    await db.pulse.track(body.type, id, vid, body.type + ':' + id);
    return jsonResponse(200, { ok: true }, NO_STORE);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}

/** POST /api/pulse/open: counts a unique receiver opening a sender's shared link. */
export async function postPulseOpen({ request }: ApiContext): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const state = await preparePost(request);
  if (state === 'bot') return jsonResponse(200, { ok: true }, NO_STORE);
  const body = asRecord(await readJsonBody(request));
  const vid = visitorId(body.vid);
  const sid = shareId(body.sid);
  const id = opportunityId(body.id);
  try {
    await requirePublishedOpportunity(id);
    await db.pulse.track('open', sid + '|' + id, vid, 'open:' + sid);
    return jsonResponse(200, { ok: true }, NO_STORE);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}

/** GET /api/pulse/opportunity/:id: public aggregate proof for one opportunity. */
export async function getPulseOpportunity({ params }: ApiContext): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const id = opportunityId(params.id);
  try {
    await requirePublishedOpportunity(id);
    const counts = await db.pulse.counts(['view:' + id, 'share:' + id]);
    return jsonResponse(
      200,
      { views: counts['view:' + id] || 0, sharers: counts['share:' + id] || 0 },
      PUBLIC_MINUTE,
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}

/** GET /api/pulse/stats: anonymous totals for today, this month and this year. */
export async function getPulseStats(): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const day = today();
  const keys = ['day:' + day, 'month:' + day.slice(0, 7), 'year:' + day.slice(0, 4)];
  try {
    const counts = await db.pulse.counts(keys);
    const [todayCount, month, year] = keys.map((key) => counts[key] || 0);
    return jsonResponse(200, { today: todayCount, month, year }, PUBLIC_LIVE);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}

/** GET /api/pulse/mine?sid=: this device's real unique-open count. */
export async function getPulseMine({ url }: ApiContext): Promise<Response> {
  if (!isAvailable()) return disabledResponse();
  const sid = shareId(url.searchParams.get('sid'));
  try {
    const counts = await db.pulse.counts(['open:' + sid]);
    return jsonResponse(200, { opens: counts['open:' + sid] || 0 }, NO_STORE);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    warnUnavailableOnce();
    return disabledResponse();
  }
}
