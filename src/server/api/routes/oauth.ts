import * as ai from '@/server/ai';
import {
  ApiError,
  NO_STORE,
  asRecord,
  getClientIp,
  jsonResponse,
  readJsonBody,
} from '@/server/api/http';
import { FAILED_LOGIN_DELAY_MS, allowLoginAttempt } from '@/server/auth/login-rate-limit';
import { getAuthConfig, getSession, login, sessionCookie } from '@/server/auth/session';
import { db } from '@/server/db';
import {
  OAuthError,
  authorizationServerMetadata,
  authorizePageQuery,
  buildRedirect,
  consumeAuthorizationCode,
  createClientId,
  issueAuthorizationCode,
  oauthHtmlError,
  parseAuthorizeRequest,
  protectedResourceMetadata,
  readClientRegistration,
  readPreset,
  readTokenDays,
  verifyCodeVerifier,
} from '@/server/oauth';
import { PRESETS } from '@/shared/ai/permission-presets';
import type { ApiContext } from '../context';

/* OAuth 2.1 (authorization code + PKCE) for MCP clients that cannot send a static Bearer token.
   The admin must sign in with the same ADMIN_USERNAME / ADMIN_PASSWORD as /admin, then approve.
   Every OAuth access token is a normal hubmcp_ token: it appears in the token list and can be
   revoked there at any time. */

const REGISTER_PER_HOUR = 20;
const TOKEN_PER_MINUTE = 30;
const AUTHORIZE_LOGIN_DELAY_MS = FAILED_LOGIN_DELAY_MS;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const oauthJson = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  jsonResponse(status, body, {
    ...NO_STORE,
    Pragma: 'no-cache',
    ...CORS,
    ...headers,
  });

const oauthError = (status: number, error: string, description: string) =>
  oauthJson(status, { error, error_description: description });

/** Redirects never cache and always keep the state the client sent. */
function redirect(location: string, headers: Record<string, string> = {}): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, 'Cache-Control': 'no-store', ...headers },
  });
}

/** `application/x-www-form-urlencoded` (OAuth standard) or a JSON body. */
async function readParams(request: Request): Promise<URLSearchParams> {
  const type = request.headers.get('content-type') || '';
  if (type.indexOf('application/json') >= 0) {
    const body = asRecord(await readJsonBody(request));
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(body)) {
      if (value != null && typeof value !== 'object') params.set(key, String(value));
    }
    return params;
  }
  return new URLSearchParams(await request.text());
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- discovery */

/** GET /api/oauth/metadata/protected-resource (also served at /.well-known/oauth-protected-resource). */
export function getProtectedResourceMetadata({ request }: ApiContext): Response {
  return oauthJson(200, protectedResourceMetadata(request), {
    'Cache-Control': 'public, max-age=300',
  });
}

/** GET /api/oauth/metadata/authorization-server (also served at /.well-known/oauth-authorization-server). */
export function getAuthorizationServerMetadata({ request }: ApiContext): Response {
  return oauthJson(200, authorizationServerMetadata(request), {
    'Cache-Control': 'public, max-age=300',
  });
}

/** OPTIONS /api/oauth/* */
export function oauthPreflight(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/* ---------------------------------------------------------------- registration */

/** POST /api/oauth/register: dynamic client registration (RFC 7591). */
export async function registerClient({ request }: ApiContext): Promise<Response> {
  const allowed = await db.rateLimit(
    'rl:oauth-register:' + getClientIp(request),
    REGISTER_PER_HOUR,
    3600,
  );
  if (!allowed) return oauthError(429, 'too_many_requests', 'Too many client registrations.');

  try {
    const registration = readClientRegistration(await readJsonBody(request));
    const clientId = createClientId(registration);
    return oauthJson(
      201,
      {
        client_id: clientId,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: registration.name,
        redirect_uris: registration.redirectUris,
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code'],
        response_types: ['code'],
        scope: 'mcp',
      },
      { 'Cache-Control': 'no-store' },
    );
  } catch (error) {
    if (error instanceof ApiError) return oauthError(error.status, error.code, error.message);
    throw error;
  }
}

/* ---------------------------------------------------------------- authorization */

/** POST /admin-backed /api/oauth/authorize: login (if needed), then approve or deny. */
export async function postAuthorize({ request }: ApiContext): Promise<Response> {
  if (!sameOrigin(request)) {
    return oauthHtmlError(403, 'طلب مرفوض', 'الطلب جاي من موقع تاني ومش مسموح بيه.');
  }

  const params = await readParams(request);
  let auth;
  try {
    auth = parseAuthorizeRequest(params);
  } catch (error) {
    if (error instanceof OAuthError && error.redirectUri) {
      return redirect(
        buildRedirect(error.redirectUri, {
          error: error.code,
          error_description: error.message,
          state: error.state,
        }),
      );
    }
    return oauthHtmlError(
      error instanceof OAuthError ? error.status : 400,
      'طلب OAuth غير صالح',
      error instanceof Error ? error.message : 'طلب غير صالح.',
    );
  }

  const pageUrl = '/oauth/authorize?' + authorizePageQuery(params);

  // The admin must be the one who approves. If this browser has no admin session, ask for the
  // same username and password as /admin first (this is the "you must be admin" gate).
  if (!getSession(request)) {
    const username = String(params.get('username') || '');
    const password = String(params.get('password') || '');
    if (!username && !password) return redirect(pageUrl);

    if (!(await allowLoginAttempt(request))) {
      return oauthHtmlError(429, 'محاولات كتير', 'جرّب تاني بعد شوية.');
    }
    try {
      getAuthConfig();
    } catch {
      return oauthHtmlError(
        503,
        'الأدمن مش متظبط',
        'ضيف ADMIN_USERNAME و ADMIN_PASSWORD و SESSION_SECRET في إعدادات البيئة.',
      );
    }
    const token = login(username, password);
    if (!token) {
      await sleep(AUTHORIZE_LOGIN_DELAY_MS);
      return redirect(pageUrl + '&auth_error=invalid_credentials');
    }
    return redirect(pageUrl, { 'Set-Cookie': sessionCookie(request, token) });
  }

  const consent = params.get('consent');
  if (consent === 'deny') {
    return redirect(
      buildRedirect(auth.redirectUri, {
        error: 'access_denied',
        error_description: 'The site owner denied the request.',
        state: auth.state,
      }),
    );
  }
  if (consent !== 'allow') return redirect(pageUrl);

  const code = await issueAuthorizationCode({
    request: auth,
    preset: readPreset(params.get('preset')),
    tokenDays: readTokenDays(params.get('expires_days')),
  });
  return redirect(
    buildRedirect(auth.redirectUri, {
      code,
      state: auth.state,
      iss: new URL(request.url).origin,
    }),
  );
}

/* ---------------------------------------------------------------- token exchange */

/** POST /api/oauth/token: exchange a one-time code (+ PKCE verifier) for an MCP bearer token. */
export async function postToken({ request }: ApiContext): Promise<Response> {
  const allowed = await db.rateLimit(
    'rl:oauth-token:' + getClientIp(request),
    TOKEN_PER_MINUTE,
    60,
  );
  if (!allowed) return oauthError(429, 'slow_down', 'Too many token requests.');

  try {
    const params = await readParams(request);
    if (params.get('grant_type') !== 'authorization_code') {
      return oauthError(400, 'unsupported_grant_type', 'Only authorization_code is supported.');
    }
    const code = params.get('code');
    const clientId = params.get('client_id');
    const redirectUri = params.get('redirect_uri');
    const verifier = params.get('code_verifier');
    if (!code || !clientId || !redirectUri || !verifier) {
      return oauthError(
        400,
        'invalid_request',
        'code, client_id, redirect_uri and code_verifier are required.',
      );
    }

    const grant = await consumeAuthorizationCode(code);
    if (!grant) return oauthError(400, 'invalid_grant', 'The code is invalid, expired, or used.');
    if (grant.cid !== clientId || grant.ru !== redirectUri) {
      return oauthError(400, 'invalid_grant', 'The code does not belong to this client.');
    }
    if (!verifyCodeVerifier(verifier, grant.cc)) {
      return oauthError(400, 'invalid_grant', 'PKCE verification failed.');
    }

    const created = await ai.createToken({
      name: ('OAuth · ' + grant.cname).slice(0, 60),
      expiresAt: grant.tokExp,
      permissions: PRESETS[grant.pre](),
    });
    await ai.audit({
      token: created.item.name,
      tokenId: created.item.id,
      tool: 'oauth_token',
      status: 'ok',
      detail: 'OAuth authorization code exchanged (client: ' + grant.cname + ')',
    });

    const expiresAt = Date.parse(grant.tokExp + 'T23:59:59Z');
    const expiresIn = Math.max(3600, Math.floor((expiresAt - Date.now()) / 1000));
    return oauthJson(200, {
      access_token: created.token,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: grant.sc,
    });
  } catch (error) {
    if (error instanceof ApiError) return oauthError(error.status, error.code, error.message);
    console.error('oauth token exchange failed:', error);
    return oauthError(500, 'server_error', 'Could not exchange the authorization code.');
  }
}
