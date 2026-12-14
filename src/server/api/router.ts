import { handleMcp } from '@/server/mcp/handler';
import { requireAdmin } from '@/server/auth/csrf';
import type { ApiContext, ApiHandler } from './context';
import { ApiError, NO_STORE, fail, jsonResponse } from './http';
import { adminCollections } from './routes/admin-collections';
import * as adminAi from './routes/admin-ai';
import { adminOverview } from './routes/admin-overview';
import { getSettingsRoute, importPlaylist, previewYoutube, putSettings } from './routes/admin-settings';
import { getSessionRoute, login, logout } from './routes/auth';
import { getHealth } from './routes/health';
import * as oauth from './routes/oauth';
import { postSuggestion } from './routes/suggestions';
import { getLatestVideoRoute, getPublic } from './routes/public';
import { getOpportunityThumbnail, uploadOpportunityThumbnail } from './routes/media';
import * as pulse from './routes/pulse';

/* The whole API in one table. `*` as a method matches any method; a trailing `/*` in a path
   matches any remaining segments. Routes are tried in order, so specific ones come first.
   Routes marked `admin` need a login session (and the CSRF header for writes). */

interface Route {
  method: string;
  /** Path starting with `/api/`; `:name` captures a segment. */
  path: string;
  handler: ApiHandler;
  admin?: boolean;
}

const routes: Route[] = [
  { method: '*', path: '/api/mcp/*', handler: ({ request }) => handleMcp(request) },
  // OAuth discovery, dynamic registration, consent POST and token exchange for MCP.
  {
    method: 'GET',
    path: '/api/oauth/metadata/protected-resource',
    handler: oauth.getProtectedResourceMetadata,
  },
  {
    method: 'GET',
    path: '/api/oauth/metadata/authorization-server',
    handler: oauth.getAuthorizationServerMetadata,
  },
  { method: 'POST', path: '/api/oauth/register', handler: oauth.registerClient },
  { method: 'POST', path: '/api/oauth/authorize', handler: oauth.postAuthorize },
  { method: 'POST', path: '/api/oauth/token', handler: oauth.postToken },
  { method: 'OPTIONS', path: '/api/oauth/*', handler: oauth.oauthPreflight },
  { method: 'GET', path: '/api/public', handler: getPublic },
  { method: 'POST', path: '/api/pulse/visit', handler: pulse.postPulseVisit },
  { method: 'POST', path: '/api/pulse/event', handler: pulse.postPulseEvent },
  { method: 'POST', path: '/api/pulse/open', handler: pulse.postPulseOpen },
  { method: 'GET', path: '/api/pulse/opportunity/:id', handler: pulse.getPulseOpportunity },
  { method: 'GET', path: '/api/pulse/mine', handler: pulse.getPulseMine },
  { method: 'GET', path: '/api/pulse/stats', handler: pulse.getPulseStats },
  {
    method: 'GET',
    path: '/api/media/opportunity-thumbnails/*',
    handler: getOpportunityThumbnail,
  },
  {
    method: 'POST',
    path: '/api/admin/media/opportunity-thumbnails',
    handler: uploadOpportunityThumbnail,
    admin: true,
  },
  { method: 'GET', path: '/api/youtube/latest', handler: getLatestVideoRoute },
  { method: 'POST', path: '/api/suggestions', handler: postSuggestion },
  { method: 'GET', path: '/api/health', handler: getHealth },
  { method: 'POST', path: '/api/auth/login', handler: login },
  { method: 'POST', path: '/api/auth/logout', handler: logout },
  { method: 'GET', path: '/api/auth/session', handler: getSessionRoute },
  { method: 'GET', path: '/api/admin/overview', handler: adminOverview, admin: true },
  { method: 'GET', path: '/api/admin/settings', handler: getSettingsRoute, admin: true },
  { method: 'PUT', path: '/api/admin/settings', handler: putSettings, admin: true },
  { method: 'POST', path: '/api/admin/youtube/preview', handler: previewYoutube, admin: true },
  { method: 'POST', path: '/api/admin/youtube/playlist', handler: importPlaylist, admin: true },
  { method: 'GET', path: '/api/admin/ai/tokens', handler: adminAi.listTokens, admin: true },
  { method: 'POST', path: '/api/admin/ai/tokens', handler: adminAi.createToken, admin: true },
  { method: 'PUT', path: '/api/admin/ai/tokens/:id', handler: adminAi.updateToken, admin: true },
  { method: 'DELETE', path: '/api/admin/ai/tokens/:id', handler: adminAi.removeToken, admin: true },
  { method: 'GET', path: '/api/admin/ai/proposals', handler: adminAi.listProposals, admin: true },
  {
    method: 'POST',
    path: '/api/admin/ai/proposals/:id/approve',
    handler: adminAi.approveProposal,
    admin: true,
  },
  {
    method: 'POST',
    path: '/api/admin/ai/proposals/:id/reject',
    handler: adminAi.rejectProposal,
    admin: true,
  },
  { method: 'GET', path: '/api/admin/ai/audit', handler: adminAi.getAuditLog, admin: true },
  { method: '*', path: '/api/admin/ai/*', handler: adminAi.aiNotFound, admin: true },
  // Everything else under /api/admin is a collection (unknown names answer 404 "unknown_collection").
  { method: '*', path: '/api/admin/*', handler: adminCollections, admin: true },
];

/** Returns the captured `:params` when the route path matches, otherwise `null`. */
function matchPath(routePath: string, segments: string[]): Record<string, string> | null {
  const pattern = routePath
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean);
  const hasWildcard = pattern[pattern.length - 1] === '*';
  const fixed = hasWildcard ? pattern.slice(0, -1) : pattern;
  if (hasWildcard ? segments.length < fixed.length : segments.length !== fixed.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < fixed.length; i++) {
    if (fixed[i].startsWith(':')) params[fixed[i].slice(1)] = segments[i];
    else if (fixed[i] !== segments[i]) return null;
  }
  return params;
}

function findRoute(method: string, segments: string[]) {
  for (const route of routes) {
    if (route.method !== '*' && route.method !== method) continue;
    const params = matchPath(route.path, segments);
    if (params) return { route, params };
  }
  return null;
}

function errorResponse(error: unknown): Response {
  const status = error instanceof ApiError ? error.status : 500;
  if (status >= 500) console.error(error);
  const code = error instanceof ApiError ? error.code : 'server_error';
  const message =
    error instanceof Error && (status < 500 || code === 'not_configured')
      ? error.message
      : 'Server error';
  const fields = error instanceof ApiError ? error.fields : undefined;
  return jsonResponse(status, { error: code, message, fields }, NO_STORE);
}

/** Maps the RFC 9728 / RFC 8414 discovery paths (served through next.config rewrites) to the API. */
function apiPathOf(pathname: string): string {
  if (
    pathname === '/.well-known/oauth-protected-resource' ||
    pathname.startsWith('/.well-known/oauth-protected-resource/')
  ) {
    return '/api/oauth/metadata/protected-resource';
  }
  if (
    pathname === '/.well-known/oauth-authorization-server' ||
    pathname.startsWith('/.well-known/oauth-authorization-server/')
  ) {
    return '/api/oauth/metadata/authorization-server';
  }
  return pathname;
}

/** Handles any `/api/*` request. Never throws: failures become JSON error responses. */
export async function handleApi(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const segments = apiPathOf(url.pathname)
      .replace(/^\/api\/?/, '')
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent);
    if (request.method === 'OPTIONS' && segments[0] !== 'mcp' && segments[0] !== 'oauth') {
      return new Response(null, { status: 204 });
    }
    const found = findRoute(request.method, segments);
    if (!found) throw fail(404, 'not_found', 'Not found');
    if (found.route.admin) requireAdmin(request);
    const context: ApiContext = { request, url, segments, params: found.params };
    return await found.route.handler(context);
  } catch (error) {
    return errorResponse(error);
  }
}
