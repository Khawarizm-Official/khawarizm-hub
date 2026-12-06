import { ApiError, NO_STORE, asRecord, jsonResponse, readJsonBody } from '@/server/api/http';
import { ToolError, audit, authenticate } from '@/server/ai';
import type { AiToken } from '@/server/ai';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import type { ToolContext } from './collection-tools';
import { executeTool } from './execute';
import {
  JSON_RPC_INVALID_PARAMS,
  JSON_RPC_INVALID_REQUEST,
  JSON_RPC_METHOD_NOT_FOUND,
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
  return new URL(origin).host === host || env.mcpAllowedOrigins.split(',').includes(origin);
}

/** POST /api/mcp */
export async function handleMcp(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse(
      405,
      {
        error: 'method_not_allowed',
        message: 'Stateless MCP endpoint: use POST (Streamable HTTP, JSON responses).',
      },
      { ...NO_STORE, Allow: 'POST' },
    );
  }
  if (!isOriginAllowed(request)) return httpError(403, MCP_SERVER_ERROR, 'Origin not allowed');
  if (!(await content.getSettings()).ai.enabled) {
    return httpError(503, MCP_SERVER_ERROR, 'MCP access is switched off by the site owner');
  }
  const token = await authenticate(readBearerToken(request));
  if (!token) {
    return httpError(401, MCP_UNAUTHORIZED, 'Unauthorized', {
      'WWW-Authenticate': 'Bearer realm="khawarizm-hub"',
    });
  }
  const allowed = await db.rateLimit(
    'rl:mcp:' + token.id,
    token.limits.perMinute,
    MCP_RATE_WINDOW_SECONDS,
  );
  if (!allowed) return httpError(429, MCP_SERVER_ERROR, 'Too many requests');

  const body = await readJsonBody(request);
  const messages = Array.isArray(body) ? body : [body];
  const replies: unknown[] = [];
  for (const message of messages) {
    const reply = await handleMessage(token, message);
    if (reply) replies.push(reply);
  }
  if (!replies.length) return new Response(null, { status: 202 });
  return jsonResponse(200, Array.isArray(body) ? replies : replies[0], NO_STORE);
}
