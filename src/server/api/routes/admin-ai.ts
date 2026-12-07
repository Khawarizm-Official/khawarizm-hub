import * as ai from '@/server/ai';
import { NO_STORE, asRecord, fail, jsonResponse, readJsonBody } from '@/server/api/http';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import type { ApiContext } from '../context';

/** Public origin of this request, used to show the MCP URL in the admin. */
function originOf(request: Request): string {
  const protocol = request.headers.get('x-forwarded-proto') || (env.isVercel ? 'https' : 'http');
  return protocol + '://' + request.headers.get('host');
}

export async function listTokens({ request }: ApiContext): Promise<Response> {
  const body = {
    items: await ai.listTokens(),
    mcpUrl: originOf(request) + '/api/mcp',
    enabled: (await content.getSettings()).ai.enabled,
  };
  return jsonResponse(200, body, NO_STORE);
}

export async function createToken({ request }: ApiContext): Promise<Response> {
  const body = asRecord(await readJsonBody(request));
  return jsonResponse(201, await ai.createToken(body), NO_STORE);
}

export async function updateToken({ request, params }: ApiContext): Promise<Response> {
  const body = asRecord(await readJsonBody(request));
  return jsonResponse(200, await ai.updateToken(params.id, body), NO_STORE);
}

export async function removeToken({ params }: ApiContext): Promise<Response> {
  return jsonResponse(200, await ai.removeToken(params.id), NO_STORE);
}

export async function listProposals(): Promise<Response> {
  return jsonResponse(200, await ai.listProposals(), NO_STORE);
}

export async function approveProposal({ params }: ApiContext): Promise<Response> {
  return jsonResponse(200, await ai.decide(params.id, true), NO_STORE);
}

export async function rejectProposal({ params }: ApiContext): Promise<Response> {
  return jsonResponse(200, await ai.decide(params.id, false), NO_STORE);
}

export async function getAuditLog(): Promise<Response> {
  return jsonResponse(200, await ai.auditLog(), NO_STORE);
}

/** Anything under /api/admin/ai/ that is not a known route. */
export function aiNotFound(): Response {
  throw fail(404, 'not_found', 'Not found');
}
