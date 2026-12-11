/* JSON-RPC / MCP protocol pieces that do not depend on the content model. */

export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

export const SERVER_INSTRUCTIONS = [
  'You manage content for Khawarizm Hub (مجتمع خوارزم), an Arabic community site that lists scholarships, competitions, courses, workshops, internships, jobs and volunteering opportunities.',
  'Call get_schema first. Before creating an opportunity, search with list_opportunities (q) to avoid duplicates.',
  'Pick the category that matches the announcement: grant, competition, course, workshop, internship, job or volunteering. Volunteering (volunteering / تطوع) means unpaid community-service roles: volunteering for a charity, an NGO, a community initiative or an event. A paid role is job (or internship when it is a training position), a training programme is internship or workshop, and a course is course. Never force a volunteering announcement into job, internship, workshop or training just because the vocabulary overlaps; if the source is genuinely ambiguous, ask instead of guessing.',
  'Never invent facts: leave a field empty when the source does not state it. Always fill the official apply link (applyUrl) from the original announcement.',
  'Deadlines: set deadlineStatus to date only with a confirmed YYYY-MM-DD deadline. Otherwise leave deadline empty and use not_announced (the source says no deadline is published), unknown (could not be verified), rolling (applications accepted continuously) or none (no fixed deadline). Never guess a date and never treat a missing deadline as expired.',
  'Use notes for important information that is missing or unclear in the source (for example when the official page does not publish a deadline).',
  'Thumbnails are optional. For an image, call prepare_opportunity_thumbnail, then upload_opportunity_thumbnail, and pass the returned key in the thumbnail field. Use an empty string to remove it; omit thumbnail when updating unrelated fields so the existing image is preserved.',
  'Write Arabic copy (clear, friendly). Publishing may be restricted: unpublished items are drafts that the owner reviews, and some changes wait in an approval queue.',
];

export type RpcId = string | number | null | undefined;

export interface RpcMessage {
  jsonrpc?: unknown;
  id?: RpcId;
  method?: unknown;
  params?: unknown;
}

export const rpcOk = (id: RpcId, result: unknown) => ({ jsonrpc: '2.0', id, result });

export const rpcError = (id: RpcId, code: number, message: string) => ({
  jsonrpc: '2.0',
  id: id == null ? null : id,
  error: { code, message },
});

export const JSON_RPC_PARSE_ERROR = -32700;
export const JSON_RPC_INVALID_REQUEST = -32600;
export const JSON_RPC_METHOD_NOT_FOUND = -32601;
export const JSON_RPC_INVALID_PARAMS = -32602;
export const JSON_RPC_INTERNAL_ERROR = -32603;
/** Implementation-defined server errors used for HTTP-level failures. */
export const MCP_SERVER_ERROR = -32000;
export const MCP_UNAUTHORIZED = -32001;

export interface JsonSchema {
  type: string;
  properties?: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
  [key: string]: unknown;
}

/** Hints that let an AI client decide when to ask the human for confirmation. */
export interface McpToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpTool {
  name: string;
  title?: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: McpToolAnnotations;
}

export const objectSchema = (
  properties: Record<string, unknown>,
  required: string[] = [],
): JsonSchema => ({ type: 'object', properties, required, additionalProperties: false });
