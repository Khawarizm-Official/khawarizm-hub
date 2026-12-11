import { createHash } from 'node:crypto';

/* Small HTTP helpers on the Web `Request` / `Response` API, so the same router runs inside a
   Next.js route handler and inside the standalone test server. */

export const NO_STORE = { 'Cache-Control': 'no-store' };

const MAX_BODY_BYTES = 200_000;
export const MAX_MCP_BODY_BYTES = 12_000_000;
const ETAG_LENGTH = 22;

/** An error that maps to an HTTP status and a stable JSON error code. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message?: string, fields?: Record<string, string>) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function fail(
  status: number,
  code: string,
  message?: string,
  fields?: Record<string, string>,
): ApiError {
  return new ApiError(status, code, message, fields);
}

export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  const responseHeaders = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  for (const [name, value] of Object.entries(headers)) responseHeaders.set(name, value);
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

/** JSON + weak ETag; a matching If-None-Match gets 304 with no body.
    `etagSource` lets volatile fields (generatedAt) stay out of the ETag. */
export function sendCached(
  request: Request,
  body: unknown,
  headers: Record<string, string>,
  etagSource?: unknown,
): Response {
  const digest = createHash('sha1')
    .update(JSON.stringify(etagSource === undefined ? body : etagSource))
    .digest('base64url')
    .slice(0, ETAG_LENGTH);
  const tag = `W/"${digest}"`;
  const withTag = { ...headers, ETag: tag };
  const sent = String(request.headers.get('if-none-match') || '')
    .split(',')
    .map((value) => value.trim());
  if (sent.includes(tag)) {
    const notModified = new Headers(withTag);
    return new Response(null, { status: 304, headers: notModified });
  }
  return jsonResponse(200, body, withTag);
}

/** Reads a JSON body. An empty body is `{}`; invalid JSON is a 400, an oversized body a 413. */
export async function readJsonBody(
  request: Request,
  maxBytes = MAX_BODY_BYTES,
): Promise<unknown> {
  const text = await request.text();
  if (!text) return {};
  if (Buffer.byteLength(text) > maxBytes) throw fail(413, 'too_large', 'Body too large');
  try {
    return JSON.parse(text);
  } catch {
    throw fail(400, 'bad_json', 'Invalid JSON');
  }
}

/** Narrows a parsed JSON value to a plain object (anything else becomes `{}`). */
export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function getClientIp(request: Request): string {
  const forwarded = String(request.headers.get('x-forwarded-for') || '');
  return forwarded.split(',')[0].trim() || 'unknown';
}

export function parseCookies(request: Request): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of String(request.headers.get('cookie') || '').split(';')) {
    const separator = part.indexOf('=');
    if (separator > 0) {
      cookies[part.slice(0, separator).trim()] = decodeURIComponent(
        part.slice(separator + 1).trim(),
      );
    }
  }
  return cookies;
}

/** Message of anything that was thrown, for log lines. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
