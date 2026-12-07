import { fail } from '@/server/api/http';
import { signPayload, verifyPayload } from './crypto';

/* Dynamic client registration (RFC 7591) without a client table: the client_id itself is a
   signed payload that carries the registered redirect URIs. Tampering is rejected by the HMAC. */

const CLIENT_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_REDIRECT_URIS = 10;
const MAX_REDIRECT_URI_LENGTH = 2048;
const MAX_CLIENT_NAME_LENGTH = 80;
const DANGEROUS_SCHEMES = ['javascript:', 'data:', 'file:', 'vbscript:', 'blob:'];

export interface OAuthClient {
  v: 1;
  t: 'client';
  name: string;
  redirectUris: string[];
  iat: number;
  exp: number;
}

const cleanName = (value: unknown): string =>
  String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_CLIENT_NAME_LENGTH);

/** https, loopback http (native apps) or a custom app scheme. Fragments are not allowed. */
export function isAllowedRedirectUri(value: string): boolean {
  if (!value || value.length > MAX_REDIRECT_URI_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol === 'https:') return true;
  if (url.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const scheme = url.protocol.toLowerCase();
  if (DANGEROUS_SCHEMES.some((bad) => scheme === bad)) return false;
  return /^[a-z][a-z0-9+.-]*:$/.test(scheme);
}

/** Validates a registration request and returns the client metadata (without the signed id). */
export function readClientRegistration(
  input: unknown,
): Omit<OAuthClient, 'v' | 't' | 'iat' | 'exp'> {
  const body = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const uris = Array.isArray(body.redirect_uris)
    ? body.redirect_uris.filter((value): value is string => typeof value === 'string')
    : [];
  const unique = [...new Set(uris)];
  if (!unique.length || unique.length > MAX_REDIRECT_URIS) {
    throw fail(
      400,
      'invalid_redirect_uri',
      'redirect_uris must contain between 1 and ' + MAX_REDIRECT_URIS + ' absolute URIs',
    );
  }
  if (!unique.every(isAllowedRedirectUri)) {
    throw fail(
      400,
      'invalid_redirect_uri',
      'Each redirect_uri must be https, loopback http, or a safe app scheme (no fragment)',
    );
  }
  return {
    name: cleanName(body.client_name) || 'MCP client',
    redirectUris: unique,
  };
}

/** Signs the client metadata into a `client_id` that needs no database row. */
export function createClientId(registration: Omit<OAuthClient, 'v' | 't' | 'iat' | 'exp'>): string {
  const now = Date.now();
  return signPayload({
    v: 1,
    t: 'client',
    name: registration.name,
    redirectUris: registration.redirectUris,
    iat: now,
    exp: now + CLIENT_TTL_MS,
  } satisfies OAuthClient);
}

/** Reads and validates a `client_id` from an authorization request. */
export function readClient(clientId: string | null | undefined): OAuthClient | null {
  const payload = verifyPayload<OAuthClient>(clientId);
  if (!payload || payload.v !== 1 || payload.t !== 'client') return null;
  if (!Array.isArray(payload.redirectUris) || !payload.redirectUris.length) return null;
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

export function clientRedirectAllowed(client: OAuthClient, redirectUri: string): boolean {
  return client.redirectUris.includes(redirectUri) && isAllowedRedirectUri(redirectUri);
}
