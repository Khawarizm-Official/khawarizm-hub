import crypto from 'node:crypto';
import { fail } from '@/server/api/http';
import { newId, now } from '@/server/content/content-service';
import { db } from '@/server/db';
import { clamp, normalizePermissions } from './permissions';
import { ToolError } from './tool-error';
import type { AiToken, PublicAiToken } from './types';

/* Tokens are shown once and stored only as a SHA-256 hash. */

const TOKEN_PREFIX = 'hubmcp_';
const TOKEN_SECRET_BYTES = 32;
const VISIBLE_PREFIX_LENGTH = 12;
const TOKEN_FORMAT = /^hubmcp_[\w-]{20,}$/;
const MAX_NAME_LENGTH = 60;
const LAST_USED_REFRESH_MS = 5 * 60 * 1000;
const DEFAULT_PER_MINUTE = 30;
const MAX_PER_MINUTE = 600;
const DEFAULT_WRITES_PER_DAY = 50;
const MAX_WRITES_PER_DAY = 5000;

const sha = (value: string) => crypto.createHash('sha256').update(String(value)).digest('hex');
const today = () => now().slice(0, 10);

export function toPublicToken(token: AiToken): PublicAiToken {
  const publicToken: Partial<AiToken> = { ...token };
  delete publicToken.hash;
  return publicToken as PublicAiToken;
}

type TokenInput = Record<string, unknown>;

/** Validates the name, expiry date and limits of a token form. */
function readTokenMeta(input: TokenInput, existing?: AiToken) {
  const rawName = input.name == null ? existing?.name || '' : input.name;
  const name = String(rawName).trim();
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw fail(422, 'validation', 'اسم التوكن مطلوب (لحد 60 حرف)', { name: 'مطلوب' });
  }
  const rawExpiry = input.expiresAt == null ? existing?.expiresAt || '' : input.expiresAt;
  const expiresAt = String(rawExpiry).trim();
  if (expiresAt && !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) {
    throw fail(422, 'validation', 'تاريخ غير صالح', { expiresAt: 'تاريخ غير صالح' });
  }
  const limits = (input.limits || existing?.limits || {}) as Record<string, unknown>;
  return {
    name,
    expiresAt,
    limits: {
      perMinute: clamp(limits.perMinute, 1, MAX_PER_MINUTE, DEFAULT_PER_MINUTE),
      writesPerDay: clamp(limits.writesPerDay, 0, MAX_WRITES_PER_DAY, DEFAULT_WRITES_PER_DAY),
    },
  };
}

export async function listTokens(): Promise<PublicAiToken[]> {
  return (await db.tokens.list()).map(toPublicToken);
}

export async function createToken(input: TokenInput) {
  const secret = TOKEN_PREFIX + crypto.randomBytes(TOKEN_SECRET_BYTES).toString('base64url');
  const token: AiToken = {
    id: newId('tok'),
    prefix: secret.slice(0, VISIBLE_PREFIX_LENGTH),
    hash: sha(secret),
    active: true,
    createdAt: now(),
    lastUsedAt: '',
    usage: { day: '', writes: 0 },
    ...readTokenMeta(input),
    permissions: normalizePermissions(input.permissions),
  };
  await db.tokens.put(token);
  return { token: secret, item: toPublicToken(token) };
}

export async function updateToken(id: string, input: TokenInput): Promise<PublicAiToken> {
  const token = await db.tokens.get(id);
  if (!token) throw fail(404, 'not_found', 'Token not found');
  Object.assign(token, readTokenMeta(input, token));
  if (input.active !== undefined) token.active = !!input.active;
  if (input.permissions) token.permissions = normalizePermissions(input.permissions);
  await db.tokens.put(token);
  return toPublicToken(token);
}

export async function removeToken(id: string): Promise<{ ok: true }> {
  if (!(await db.tokens.remove(id))) throw fail(404, 'not_found', 'Token not found');
  return { ok: true };
}

/** Finds the active, unexpired token for a bearer secret, or `null`. */
export async function authenticate(secret: string | null | undefined): Promise<AiToken | null> {
  if (!secret || !TOKEN_FORMAT.test(secret)) return null;
  // Exact lookup of a SHA-256 of a 256-bit random token.
  const token = await db.tokens.byHash(sha(secret));
  if (!token || !token.active) return null;
  if (token.expiresAt && token.expiresAt < today()) return null;
  const stale =
    !token.lastUsedAt || Date.now() - Date.parse(token.lastUsedAt) > LAST_USED_REFRESH_MS;
  if (stale) {
    const fresh = await db.tokens.get(token.id);
    if (fresh) {
      fresh.lastUsedAt = now();
      await db.tokens.put(fresh);
      token.lastUsedAt = fresh.lastUsedAt;
    }
  }
  return token;
}

/** Throws a tool error once the token used up its writes for today. */
export function checkQuota(token: AiToken): void {
  const max = token.limits.writesPerDay;
  if (!max) return;
  const usage =
    token.usage && token.usage.day === today() ? token.usage : { day: today(), writes: 0 };
  if (usage.writes >= max) {
    throw new ToolError(
      `Daily write limit reached (${max}). Try again tomorrow or ask the owner to raise it.`,
    );
  }
}

/** Counts one write against the daily quota. Best effort: the write itself already happened,
    so a failure here is logged and never reported to the AI (it would retry and duplicate). */
export async function countWrite(token: AiToken): Promise<void> {
  try {
    const stored = await db.tokens.get(token.id);
    if (!stored) return;
    if (!stored.usage || stored.usage.day !== today()) stored.usage = { day: today(), writes: 0 };
    stored.usage.writes++;
    token.usage = stored.usage;
    await db.tokens.put(stored);
  } catch (error) {
    console.error('write quota not counted:', error instanceof Error ? error.message : error);
  }
}
