import { db } from '@/server/db';
import { isOAuthPreset, type OAuthPresetName } from '@/shared/ai/permission-presets';
import { clientRedirectAllowed, readClient, type OAuthClient } from './clients';
import { randomToken, sha256, sha256Base64Url, signPayload, verifyPayload } from './crypto';

/* The authorization endpoint: validates an OAuth 2.1 + PKCE request, then issues a short-lived,
   one-time authorization code. The code is signed AND stored (as a hash) so it cannot be replayed. */

const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_VERIFIER_PATTERN = /^[A-Za-z0-9._~-]{43,128}$/;
const CODE_CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const MAX_STATE_LENGTH = 512;
const MAX_SCOPE_LENGTH = 100;
const MIN_TOKEN_DAYS = 1;
const MAX_TOKEN_DAYS = 365;
export const DEFAULT_TOKEN_DAYS = 30;

export const AUTHORIZE_FIELDS = [
  'response_type',
  'client_id',
  'redirect_uri',
  'state',
  'code_challenge',
  'code_challenge_method',
  'scope',
] as const;

export interface AuthorizeRequest {
  client: OAuthClient;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scope: string;
}

export interface AuthorizationCode {
  v: 1;
  t: 'code';
  cid: string;
  cname: string;
  ru: string;
  cc: string;
  sc: string;
  pre: OAuthPresetName;
  exp: number;
  tokExp: string;
  /** Unique code id, so two codes issued in the same millisecond never collide. */
  n: string;
}

export class OAuthError extends Error {
  readonly code: string;
  readonly status: number;
  readonly redirectUri?: string;
  readonly state?: string;

  constructor(
    code: string,
    description: string,
    options: { status?: number; redirectUri?: string; state?: string } = {},
  ) {
    super(description);
    this.code = code;
    this.status = options.status || 400;
    this.redirectUri = options.redirectUri;
    this.state = options.state;
  }
}

/** Parses and validates the query/body of an authorization request. Throws `OAuthError`. */
export function parseAuthorizeRequest(params: URLSearchParams): AuthorizeRequest {
  const clientId = params.get('client_id') || '';
  const client = readClient(clientId);
  if (!client) {
    throw new OAuthError(
      'invalid_client',
      'Unknown or expired client_id. Register the client again.',
      {
        status: 400,
      },
    );
  }

  const redirectUri = params.get('redirect_uri') || '';
  if (!clientRedirectAllowed(client, redirectUri)) {
    throw new OAuthError(
      'invalid_request',
      'redirect_uri is missing or is not registered for this client.',
      { status: 400 },
    );
  }

  const state = (params.get('state') || '').slice(0, MAX_STATE_LENGTH);
  const fail = (code: string, description: string) =>
    new OAuthError(code, description, { redirectUri, state });

  if (params.get('response_type') !== 'code') {
    throw fail('unsupported_response_type', 'Only response_type=code is supported.');
  }

  const codeChallenge = params.get('code_challenge') || '';
  if (!CODE_CHALLENGE_PATTERN.test(codeChallenge)) {
    throw fail('invalid_request', 'PKCE code_challenge is required.');
  }
  if ((params.get('code_challenge_method') || '') !== 'S256') {
    throw fail('invalid_request', 'Only code_challenge_method=S256 is supported.');
  }

  const scope = (params.get('scope') || 'mcp').slice(0, MAX_SCOPE_LENGTH);
  if (!/^[A-Za-z0-9_.:-]+$/.test(scope)) {
    throw fail('invalid_scope', 'The requested scope is not supported.');
  }

  return { client, clientId, redirectUri, state, codeChallenge, scope };
}

/** Validates a PKCE verifier against the challenge stored in the authorization code. */
export function verifyCodeVerifier(
  verifier: string | null | undefined,
  challenge: string,
): boolean {
  if (!verifier || !CODE_VERIFIER_PATTERN.test(verifier)) return false;
  return sha256Base64Url(verifier) === challenge;
}

export function readTokenDays(value: unknown): number {
  const days = parseInt(String(value ?? ''), 10);
  if (Number.isNaN(days)) return DEFAULT_TOKEN_DAYS;
  return Math.max(MIN_TOKEN_DAYS, Math.min(MAX_TOKEN_DAYS, days));
}

/** `YYYY-MM-DD` (UTC) after `days` days; the same format AI tokens use for expiry. */
export function tokenExpiryDate(days: number): string {
  return new Date(Date.now() + readTokenDays(days) * 86_400_000).toISOString().slice(0, 10);
}

export function readPreset(value: unknown): OAuthPresetName {
  return isOAuthPreset(value) ? value : 'drafts';
}

/** Creates a signed, one-time code and stores only its hash. */
export async function issueAuthorizationCode(input: {
  request: AuthorizeRequest;
  preset: OAuthPresetName;
  tokenDays: number;
}): Promise<string> {
  const { request } = input;
  const payload: AuthorizationCode = {
    v: 1,
    t: 'code',
    cid: request.clientId,
    cname: request.client.name,
    ru: request.redirectUri,
    cc: request.codeChallenge,
    sc: request.scope,
    pre: input.preset,
    exp: Date.now() + CODE_TTL_MS,
    tokExp: tokenExpiryDate(input.tokenDays),
    n: randomToken(12),
  };
  const code = signPayload(payload);
  await db.oauthCodes.put(sha256(code), payload.exp);
  return code;
}

/** Exchanges a code once; returns `null` when it is unknown, expired, or already used. */
export async function consumeAuthorizationCode(
  code: string | null | undefined,
): Promise<AuthorizationCode | null> {
  if (!code || code.length > 8192) return null;
  const payload = verifyPayload<AuthorizationCode>(code);
  if (!payload || payload.v !== 1 || payload.t !== 'code') return null;
  const claimed = await db.oauthCodes.consume(sha256(code));
  if (!claimed || payload.exp < Date.now()) return null;
  return payload;
}

/** Adds OAuth response parameters to the registered redirect URI, preserving its own query. */
export function buildRedirect(
  redirectUri: string,
  values: Record<string, string | undefined>,
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

/** Only the OAuth parameters, for redirecting the browser back to the consent page. */
export function authorizePageQuery(params: URLSearchParams): string {
  const query = new URLSearchParams();
  for (const key of AUTHORIZE_FIELDS) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return query.toString();
}
