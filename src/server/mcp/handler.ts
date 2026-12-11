import {
  ApiError,
  NO_STORE,
  MAX_MCP_BODY_BYTES,
  asRecord,
  getClientIp,
  jsonResponse,
  messageOf,
  readJsonBody,
} from '@/server/api/http';
import { ToolError, audit, authenticate } from '@/server/ai';
import type { AiToken } from '@/server/ai';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import { originOf } from '@/server/oauth';
import type { ToolContext } from './collection-tools';
import { executeTool } from './execute';
import {
  JSON_RPC_INTERNAL_ERROR,
  JSON_RPC_INVALID_PARAMS,
  JSON_RPC_INVALID_REQUEST,
  JSON_RPC_METHOD_NOT_FOUND,
  JSON_RPC_PARSE_ERROR,
  MCP_SERVER_ERROR,
  MCP_UNAUTHORIZED,
  PROTOCOL_VERSIONS,
  SERVER_INSTRUCTIONS,
  rpcError,
  rpcOk,
  type RpcMessage,
} from './protocol';
import { buildTools } from './tools-from-schema';

/* MCP server (Streamable HTTP, stateless, JSON responses) at POST /api/mcp.
   Auth: "Authorization: Bearer hubmcp_..." (a token made in /admin -> AI). */

const SERVER_INFO = { name: 'khawarizm-hub', title: 'Khawarizm Hub', version: '1.0.0' };
const MCP_RATE_WINDOW_SECONDS = 60;
const AUDIT_DETAIL_MAX = 200;
/** Failed logins per IP per minute before the endpoint answers 429 (successful calls are not counted). */
const MCP_AUTH_FAILURES_PER_MINUTE = 20;
const CORS_MAX_AGE_SECONDS = '600';

const textResult = (id: RpcMessage['id'], text: string, isError: boolean) =>
  rpcOk(id, { content: [{ type: 'text', text }], isError });

async function callTool(token: AiToken, message: RpcMessage) {
  const params = asRecord(message.params);
  const name = params.name;
  if (typeof name !== 'string')
    return rpcError(message.id, JSON_RPC_INVALID_PARAMS, 'Missing tool name');
  const ctx: ToolContext = {};
  const who = { token: token.name, tokenId: token.id, tool: name };
  if (!buildTools(token.permissions).some((tool) => tool.name === name)) {
    await audit({ ...who, status: 'denied', detail: 'tool not available for this token' });
    return textResult(message.id, 'Tool not available for this token: ' + name, true);
  }
  try {
    const result = await executeTool(token, name, asRecord(params.arguments), ctx);
    if (ctx.write) {
      const detail =
        result && typeof result === 'object' ? (result as { status?: string }).status : undefined;
      await audit({
        ...who,
        collection: ctx.collection,
        id: ctx.id,
        status: ctx.status || 'ok',
        detail,
      });
    }
    return textResult(message.id, JSON.stringify(result, null, 1), false);
  } catch (error) {
    const isToolError = error instanceof ToolError;
    const isReportable =
      error instanceof ApiError && (error.status === 422 || error.status === 404);
    if (!isToolError && !isReportable) throw error;
    const text =
      error instanceof ApiError && error.status === 422
        ? 'Validation failed: ' + JSON.stringify(error.fields || {})
        : error.message;
    await audit({
      ...who,
      collection: ctx.collection,
      id: ctx.id,
      status: isToolError && error.denied ? 'denied' : 'error',
      detail: text.slice(0, AUDIT_DETAIL_MAX),
    });
    return textResult(message.id, text, true);
  }
}

function initialize(message: RpcMessage) {
  const requested = asRecord(message.params).protocolVersion as string;
  return rpcOk(message.id, {
    protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
    capabilities: { tools: { listChanged: false } },
    serverInfo: SERVER_INFO,
    instructions: SERVER_INSTRUCTIONS.join('\n'),
  });
}

/** Handles one JSON-RPC message; returns `null` for notifications (no reply). */
async function handleMessage(token: AiToken, raw: unknown) {
  const message = (raw && typeof raw === 'object' ? raw : null) as RpcMessage | null;
  if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return rpcError(message?.id, JSON_RPC_INVALID_REQUEST, 'Invalid Request');
  }
  const isNotification = message.id === undefined || message.id === null;
  switch (message.method) {
    case 'initialize':
      return initialize(message);
    case 'ping':
      return rpcOk(message.id, {});
    case 'tools/list':
      return rpcOk(message.id, { tools: buildTools(token.permissions) });
    case 'tools/call':
      return callTool(token, message);
    default:
      return isNotification
        ? null
        : rpcError(message.id, JSON_RPC_METHOD_NOT_FOUND, 'Method not found');
  }
}

const httpError = (
  status: number,
  code: number,
  message: string,
  headers: Record<string, string> = {},
) => jsonResponse(status, rpcError(null, code, message), { ...NO_STORE, ...headers });

function readBearerToken(request: Request): string | null {
  const match = String(request.headers.get('authorization') || '').match(/^Bearer\s+(\S+)/i);
  let secret = match ? match[1] : null;
  if (!secret && env.mcpAllowUrlToken) secret = new URL(request.url).searchParams.get('token');
  return secret;
}

function isOriginAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return true;
  if (
    env.mcpAllowedOrigins
      .split(',')
      .map((value) => value.trim())
      .includes(origin)
  )
    return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** CORS headers for browser based clients; only for an allowed Origin (server-to-server sends none). */
function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin');
  if (!origin || !isOriginAllowed(request)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Authorization, Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id',
    'Access-Control-Max-Age': CORS_MAX_AGE_SECONDS,
    Vary: 'Origin',
  };
}

/** Runs every message of a request; one failing message never takes the others (or the HTTP reply) down. */
async function handleMessages(token: AiToken, body: unknown): Promise<Response> {
  const messages = Array.isArray(body) ? body : [body];
  const replies: unknown[] = [];
  for (const message of messages) {
    try {
      const reply = await handleMessage(token, message);
      if (reply) replies.push(reply);
    } catch (error) {
      console.error('mcp message failed:', messageOf(error));
      const id = asRecord(message).id as RpcMessage['id'];
      if (id !== undefined && id !== null) {
        replies.push(rpcError(id, JSON_RPC_INTERNAL_ERROR, 'Internal error'));
      }
    }
  }
  if (!replies.length) return new Response(null, { status: 202 });
  return jsonResponse(200, Array.isArray(body) ? replies : replies[0], NO_STORE);
}

async function handleMcpRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (request.method !== 'POST') {
    return jsonResponse(
      405,
      {
        error: 'method_not_allowed',
        message: 'Stateless MCP endpoint: use POST (Streamable HTTP, JSON responses).',
      },
      { ...NO_STORE, Allow: 'POST, OPTIONS' },
    );
  }
  if (!isOriginAllowed(request)) return httpError(403, MCP_SERVER_ERROR, 'Origin not allowed');

  // The kill switch and the token are independent reads: do them in one round trip.
  const [settings, token] = await Promise.all([
    content.getSettings(),
    authenticate(readBearerToken(request)),
  ]);
  if (!settings.ai.enabled) {
    return httpError(503, MCP_SERVER_ERROR, 'MCP access is switched off by the site owner');
  }
  if (!token) {
    // Only FAILED logins are counted, so a normal client pays no extra round trip.
    const allowed = await db.rateLimit(
      'rl:mcp-auth:' + getClientIp(request),
      MCP_AUTH_FAILURES_PER_MINUTE,
      MCP_RATE_WINDOW_SECONDS,
    );
    if (!allowed)
      return httpError(429, MCP_SERVER_ERROR, 'Too many requests', { 'Retry-After': '60' });
    // Point OAuth-capable clients at the discovery document (RFC 9728 / MCP auth).
    return httpError(401, MCP_UNAUTHORIZED, 'Unauthorized', {
      'WWW-Authenticate':
        'Bearer realm="khawarizm-hub", resource_metadata="' +
        originOf(request) +
        '/.well-known/oauth-protected-resource"',
    });
  }
  const allowed = await db.rateLimit(
    'rl:mcp:' + token.id,
    token.limits.perMinute,
    MCP_RATE_WINDOW_SECONDS,
  );
  if (!allowed)
    return httpError(429, MCP_SERVER_ERROR, 'Too many requests', { 'Retry-After': '60' });

  let body: unknown;
  try {
    body = await readJsonBody(request, MAX_MCP_BODY_BYTES);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    // A broken body is a JSON-RPC error, not the site's REST error shape.
    return httpError(error.status === 413 ? 413 : 400, JSON_RPC_PARSE_ERROR, error.message);
  }
  return handleMessages(token, body);
}

/** POST /api/mcp (also answers the CORS preflight). Always replies in JSON-RPC, never an HTML error page. */
export async function handleMcp(request: Request): Promise<Response> {
  let response: Response;
  try {
    response = await handleMcpRequest(request);
  } catch (error) {
    console.error('mcp request failed:', messageOf(error));
    response = httpError(500, JSON_RPC_INTERNAL_ERROR, 'Internal error');
  }
  for (const [name, value] of Object.entries(corsHeaders(request)))
    response.headers.set(name, value);
  return response;
}
