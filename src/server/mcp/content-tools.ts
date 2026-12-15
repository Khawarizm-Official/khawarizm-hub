import { ApiError } from '@/server/api/http';
import { ToolError, checkQuota, countWrite, propose } from '@/server/ai';
import type { AiToken, CollectionPermissions } from '@/server/ai';
import * as content from '@/server/content/content-service';
import { cleanFields } from '@/server/content/validate';
import { db } from '@/server/db';
import { collections } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { denied, diffItems, runCollectionTool, versionArg, type ToolContext } from './collection-tools';
import { objectSchema, type McpTool } from './protocol';
import type { CollectionAction } from './tools-from-schema';

/* Cross-collection safety tools: validate, preview, history, rollback, bulk updates, publishing
   and the approval queue as the AI sees it. They reuse the per-collection permissions. */

type Args = Record<string, unknown>;

/** Collections these tools cover (the suggestions inbox is the owner's, not content to edit). */
export const MANAGED: CollectionName[] = ['opportunities', 'courses', 'groups', 'activities'];
const SINGULAR: Record<string, string> = {
  opportunities: 'opportunity',
  courses: 'course',
  groups: 'group',
  activities: 'activity',
};
const MAX_BULK = 50;
const TITLE_MAX = 80;


export const BULK_TOOLS: Record<string, CollectionName> = {};
export const PUBLISH_TOOLS: Record<string, [boolean, CollectionName]> = {};
for (const name of MANAGED) {
  BULK_TOOLS['bulk_update_' + name] = name;
  if (collections[name].fields.some((field) => field.key === 'published')) {
    PUBLISH_TOOLS['publish_' + SINGULAR[name]] = [true, name];
    PUBLISH_TOOLS['unpublish_' + SINGULAR[name]] = [false, name];
  }
}

export const CONTENT_TOOL_NAMES = new Set([
  'validate_content',
  'preview_content_update',
  'get_content_history',
  'get_content_version',
  'rollback_content',
  'list_my_proposals',
  'get_proposal',
  ...Object.keys(BULK_TOOLS),
  ...Object.keys(PUBLISH_TOOLS),
]);

const canRead = (p: CollectionPermissions) => p.read !== 'none';
const canWrite = (p: CollectionPermissions) => p.update !== 'deny' || p.create !== 'deny';

/* ---------------------------------------------------------------- definitions */

export function contentToolDefinitions(
  permissions: Record<CollectionName, CollectionPermissions>,
): McpTool[] {
  const tools: McpTool[] = [];
  const readable = MANAGED.filter((name) => canRead(permissions[name]));
  const writable = MANAGED.filter((name) => canWrite(permissions[name]));
  const updatable = MANAGED.filter((name) => permissions[name].update !== 'deny');
  const idProps = (list: CollectionName[]) => ({
    collection: { type: 'string', enum: list },
    id: { type: 'string' },
  });
  if (writable.length) {
    tools.push({
      name: 'validate_content',
      description:
        'Check fields against the schema WITHOUT saving: returns valid, per-field errors and the cleaned values. Pass id to validate a partial update of an existing item; omit id to validate a new item.',
      inputSchema: objectSchema(
        {
          collection: { type: 'string', enum: writable },
          id: { type: 'string' },
          fields: { type: 'object', description: 'The same fields you would send to create/update.' },
        },
        ['collection', 'fields'],
      ),
    });
  }
  if (updatable.length) {
    tools.push({
      name: 'preview_content_update',
      description:
        'Show exactly what an update would change (field by field, before/after) without saving. The result includes the current version.',
      inputSchema: objectSchema(
        { ...idProps(updatable), fields: { type: 'object' } },
        ['collection', 'id', 'fields'],
      ),
    });
  }
  if (readable.length) {
    tools.push(
      {
        name: 'get_content_history',
        description:
          'Saved versions of one item, newest first (version, time, who, action). The newest 20 are kept. Works for deleted items too (needs read access to all).',
        inputSchema: objectSchema(idProps(readable), ['collection', 'id']),
      },
      {
        name: 'get_content_version',
        description: 'The full item as it was at one saved version.',
        inputSchema: objectSchema(
          { ...idProps(readable), version: { type: 'integer', minimum: 1 } },
          ['collection', 'id', 'version'],
        ),
      },
    );
  }
  if (updatable.length) {
    tools.push({
      name: 'rollback_content',
      description:
        'Restore the editable fields of an item to a saved version. Creates a NEW version (history is never rewritten). The published switch is not restored. Needs update permission; may go to the approval queue.',
      inputSchema: objectSchema(
        {
          ...idProps(updatable),
          version: { type: 'integer', minimum: 1 },
          expectedVersion: { type: 'integer' },
          dryRun: { type: 'boolean' },
        },
        ['collection', 'id', 'version'],
      ),
    });
  }
  for (const name of updatable) {
    tools.push({
      name: 'bulk_update_' + name,
      description: `Update up to ${MAX_BULK} ${collections[name].label} in one call. updates = [{id, expectedVersion?, ...fields}]. Every item follows the same permission, approval and publish rules as update_${SINGULAR[name]}. Returns a result per item. atomic=true validates everything first and applies nothing if any item is invalid. dryRun=true saves nothing.`,
      inputSchema: objectSchema(
        {
          updates: {
            type: 'array',
            maxItems: MAX_BULK,
            items: { type: 'object', description: 'id plus the fields to change.' },
          },
          atomic: { type: 'boolean' },
          dryRun: { type: 'boolean' },
        },
        ['updates'],
      ),
    });
  }
  for (const [tool, [publish, name]] of Object.entries(PUBLISH_TOOLS)) {
    if (permissions[name].publish === 'deny') continue;
    const note =
      permissions[name].publish === 'approval' ? ' Goes to the owner approval queue.' : '';
    tools.push({
      name: tool,
      description: `${publish ? 'Publish' : 'Unpublish (back to draft)'} one ${SINGULAR[name]} (id) or several (ids, up to ${MAX_BULK}). Other fields are untouched.${note}`,
      inputSchema: objectSchema({
        id: { type: 'string' },
        ids: { type: 'array', items: { type: 'string' }, maxItems: MAX_BULK },
        expectedVersion: { type: 'integer', description: 'Only with a single id.' },
        dryRun: { type: 'boolean' },
      }),
    });
  }
  tools.push(
    {
      name: 'list_my_proposals',
      description:
        'Changes this token sent to the owner approval queue and where each stands (pending, approved, rejected, failed). Approval-mode writes, publish requests and settings changes all appear here.',
      inputSchema: objectSchema({
        status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'failed'] },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
      }),
    },
    {
      name: 'get_proposal',
      description: 'One of this token\'s proposals with its payload, decision time and any failure reason.',
      inputSchema: objectSchema({ id: { type: 'string' } }, ['id']),
    },
  );
  return tools;
}

/* ---------------------------------------------------------------- helpers */

function pickCollection(token: AiToken, args: Args, need: 'read' | 'write' | 'update') {
  const name = String(args.collection || '') as CollectionName;
  if (!MANAGED.includes(name)) throw new ToolError('Unknown collection: ' + name);
  const access = token.permissions.collections[name];
  if (need === 'read' && !canRead(access)) throw denied('read', name);
  if (need === 'write' && !canWrite(access)) throw denied('write', name);
  if (need === 'update' && access.update === 'deny') throw denied('update', name);
  return { name, access };
}

const titleOf = (name: CollectionName, item: { [key: string]: unknown }) =>
  String(item[collections[name].titleField] || '').slice(0, TITLE_MAX);

/** Fields of a snapshot that a rollback may restore for this token. */
function restorable(name: CollectionName, access: CollectionPermissions, snapshot: Args) {
  const values: Args = {};
  const skipped: string[] = [];
  for (const field of collections[name].fields) {
    if (field.readonly || field.key === 'published') continue;
    if (snapshot[field.key] === undefined) continue;
    if (access.denyFields.includes(field.key)) skipped.push(field.key);
    else values[field.key] = snapshot[field.key];
  }
  // Lessons are merged by videoId on save, so keys the snapshot lacks must be cleared explicitly.
  if (name === 'courses' && Array.isArray(values.lessons)) {
    values.lessons = (values.lessons as Args[]).map((lesson) => ({
      description: '',
      sectionId: '',
      resources: [],
      ...lesson,
    }));
  }
  return { values, skipped };
}

function fieldErrors(error: unknown): Record<string, string> | null {
  if (error instanceof ApiError && error.status === 422) {
    return (error.fields || {}) as Record<string, string>;
  }
  return null;
}

/* ---------------------------------------------------------------- tools */

async function validateContent(token: AiToken, args: Args) {
  const { name, access } = pickCollection(token, args, 'write');
  const fields = (args.fields && typeof args.fields === 'object' ? args.fields : {}) as Args;
  const forbidden = Object.keys(fields).filter(
    (key) => access.denyFields.includes(key) || collections[name].fields.find((f) => f.key === key)?.readonly,
  );
  if (forbidden.length) throw new ToolError('Not allowed to set: ' + forbidden.join(', '), { denied: true });
  const known = new Set(collections[name].fields.map((field) => field.key));
  const unknown = Object.keys(fields).filter((key) => !known.has(key));
  const editable = collections[name].fields.filter((field) => !field.readonly);
  try {
    if (args.id) {
      const { current, next } = await content.previewUpdate(name, String(args.id), fields);
      return {
        valid: true,
        errors: {},
        unknownFields: unknown,
        version: content.versionOf(current),
        changes: diffItems(current, next),
      };
    }
    return { valid: true, errors: {}, unknownFields: unknown, cleaned: cleanFields(editable, fields) };
  } catch (error) {
    const errors = fieldErrors(error);
    if (!errors) throw error;
    return { valid: false, errors, unknownFields: unknown };
  }
}

async function previewUpdate(token: AiToken, args: Args) {
  const { name } = pickCollection(token, args, 'update');
  const fields = (args.fields && typeof args.fields === 'object' ? args.fields : {}) as Args;
  const { current, next } = await content.previewUpdate(name, String(args.id || ''), fields);
  return {
    id: current.id,
    version: content.versionOf(current),
    changes: diffItems(current, next),
    changed: diffItems(current, next).length > 0,
  };
}

async function readableItem(name: CollectionName, access: CollectionPermissions, id: string) {
  const item = await db.get(name, id);
  if (item) {
    if (access.read === 'published' && !item.published) throw new ToolError('Not found');
    return item;
  }
  // A deleted item can only be inspected by a token that may read everything.
  if (access.read !== 'all') throw new ToolError('Not found');
  return null;
}

async function history(token: AiToken, args: Args) {
  const { name, access } = pickCollection(token, args, 'read');
  const id = String(args.id || '');
  const item = await readableItem(name, access, id);
  const entries = await db.history.list(id);
  return {
    id,
    exists: !!item,
    currentVersion: item ? content.versionOf(item) : null,
    versions: entries
      .filter((entry) => entry.collection === name)
      .map((entry) => ({
        version: entry.version,
        at: entry.at,
        by: entry.by,
        action: entry.action,
        title: titleOf(name, entry.snapshot),
      })),
    note: item && item.version === undefined ? 'This item has not been edited since versioning began.' : undefined,
  };
}

async function versionSnapshot(token: AiToken, args: Args) {
  const { name, access } = pickCollection(token, args, 'read');
  const id = String(args.id || '');
  await readableItem(name, access, id);
  const entry = await db.history.get(id, Number(args.version));
  if (!entry || entry.collection !== name) throw new ToolError('No saved version ' + args.version);
  const visible = Object.fromEntries(
    Object.entries(entry.snapshot).filter(([key]) => !access.denyFields.includes(key)),
  );
  return { id, version: entry.version, at: entry.at, by: entry.by, action: entry.action, item: visible };
}

async function rollback(token: AiToken, args: Args, ctx: ToolContext) {
  const { name, access } = pickCollection(token, args, 'update');
  const id = String(args.id || '');
  const current = await content.get(name, id);
  ctx.collection = name;
  ctx.id = id;
  const entry = await db.history.get(id, Number(args.version));
  if (!entry || entry.collection !== name) throw new ToolError('No saved version ' + args.version);
  const { values, skipped } = restorable(name, access, entry.snapshot);
  const { next } = await content.previewUpdate(name, id, values);
  const changes = diffItems(current, next);
  const notes = skipped.length ? ['Not restored (not allowed for this token): ' + skipped.join(', ')] : [];
  const version = content.versionOf(current);
  if (args.dryRun === true || !changes.length) {
    return {
      status: changes.length ? 'dry_run' : 'unchanged',
      id,
      version,
      restoringVersion: entry.version,
      changes,
      notes,
    };
  }
  checkQuota(token);
  ctx.write = true;
  const expectedVersion = versionArg(args);
  if (access.update === 'approval') {
    const proposal = await propose(token, {
      kind: 'update',
      collection: name,
      targetId: id,
      payload: values,
      baseVersion: expectedVersion ?? version,
      summary: `استرجاع النسخة ${entry.version}: ` + titleOf(name, current),
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id, changes, notes };
  }
  const saved = await content.update(name, id, values, {
    by: token.name,
    expectedVersion,
    action: 'rollback',
  });
  await countWrite(token);
  return {
    status: 'rolled_back',
    id,
    version: content.versionOf(saved),
    restoredFromVersion: entry.version,
    changes,
    notes,
  };
}

interface ItemResult {
  id: string;
  ok: boolean;
  status?: string;
  version?: number;
  error?: string;
  fields?: Record<string, string>;
}

/** Runs `work` for one item and turns tool/validation/version errors into a per-item result. */
async function perItem(id: string, work: () => Promise<Record<string, unknown>>): Promise<ItemResult> {
  try {
    const out = await work();
    return { id, ok: true, status: String(out.status || 'ok'), version: out.version as number | undefined };
  } catch (error) {
    if (error instanceof ToolError) return { id, ok: false, error: error.message };
    const fields = fieldErrors(error);
    if (fields) return { id, ok: false, error: 'Validation failed', fields };
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return { id, ok: false, error: error.message };
    }
    throw error;
  }
}

async function bulkUpdate(token: AiToken, name: CollectionName, args: Args, ctx: ToolContext) {
  const updates = Array.isArray(args.updates) ? (args.updates as Args[]) : [];
  if (!updates.length) throw new ToolError('updates must be a non-empty list.');
  if (updates.length > MAX_BULK) throw new ToolError(`At most ${MAX_BULK} updates per call.`);
  const run = (update: Args, dryRun: boolean) =>
    runCollectionTool(token, 'update' as CollectionAction, name, { ...update, dryRun }, ctx);
  const identify = (update: Args) => String(update?.id || '');
  const wantDry = args.dryRun === true;
  const results: ItemResult[] = [];
  if (args.atomic === true || wantDry) {
    for (const update of updates) {
      results.push(await perItem(identify(update), () => run(update || {}, true) as Promise<Record<string, unknown>>));
    }
    if (wantDry || results.some((result) => !result.ok)) {
      return {
        status: wantDry ? 'dry_run' : 'nothing_applied',
        applied: 0,
        failed: results.filter((result) => !result.ok).length,
        results,
      };
    }
    results.length = 0;
  }
  for (const update of updates) {
    results.push(await perItem(identify(update), () => run(update || {}, false) as Promise<Record<string, unknown>>));
  }
  const failed = results.filter((result) => !result.ok).length;
  return { status: failed ? 'partial' : 'updated', applied: results.length - failed, failed, results };
}

async function publishTools(
  token: AiToken,
  publish: boolean,
  name: CollectionName,
  args: Args,
  ctx: ToolContext,
) {
  const mode = token.permissions.collections[name].publish;
  if (mode === 'deny') throw denied(publish ? 'publish' : 'unpublish', name);
  const ids = Array.isArray(args.ids) ? (args.ids as unknown[]).map(String) : [];
  if (args.id) ids.unshift(String(args.id));
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) throw new ToolError('Pass id or ids.');
  if (unique.length > MAX_BULK) throw new ToolError(`At most ${MAX_BULK} ids per call.`);
  const dryRun = args.dryRun === true;
  const expectedVersion = unique.length === 1 ? versionArg(args) : undefined;
  const results: ItemResult[] = [];
  for (const id of unique) {
    results.push(
      await perItem(id, async () => {
        const current = await content.get(name, id);
        if (!!current.published === publish) {
          return { status: publish ? 'already_published' : 'already_draft', version: content.versionOf(current) };
        }
        if (dryRun) return { status: 'dry_run', version: content.versionOf(current) };
        checkQuota(token);
        ctx.write = true;
        ctx.collection = name;
        if (mode === 'approval') {
          const proposal = await propose(token, {
            kind: 'update',
            collection: name,
            targetId: id,
            payload: { published: publish },
            baseVersion: expectedVersion,
            summary: (publish ? 'نشر: ' : 'إلغاء نشر: ') + titleOf(name, current),
          });
          await countWrite(token);
          ctx.status = 'pending';
          return { status: 'pending_approval:' + proposal.id, version: content.versionOf(current) };
        }
        const saved = await content.update(name, id, { published: publish }, { by: token.name, expectedVersion });
        await countWrite(token);
        return { status: publish ? 'published' : 'unpublished', version: content.versionOf(saved) };
      }),
    );
  }
  if (unique.length === 1) ctx.id = unique[0];
  const failed = results.filter((result) => !result.ok).length;
  return { status: failed ? (failed === results.length ? 'failed' : 'partial') : 'ok', failed, results };
}

async function myProposals(token: AiToken, args: Args) {
  const limit = Math.max(1, Math.min(50, parseInt(String(args.limit), 10) || 20));
  const status = String(args.status || '');
  const all = (await db.proposals.list(300)).filter(
    (proposal) => proposal.tokenId === token.id && (!status || proposal.status === status),
  );
  return {
    total: all.length,
    proposals: all.slice(0, limit).map((proposal) => ({
      id: proposal.id,
      status: proposal.status,
      kind: proposal.kind,
      collection: proposal.collection || proposal.group || null,
      targetId: proposal.targetId || null,
      summary: proposal.summary,
      createdAt: proposal.createdAt,
      decidedAt: proposal.decidedAt || null,
      createdItemId: proposal.result || null,
      error: proposal.error || null,
    })),
    note: 'pending = waiting for the owner; approved = applied; rejected = declined; failed = approved but could not be applied (see error, usually the item changed since).',
  };
}

async function oneProposal(token: AiToken, args: Args) {
  const proposal = await db.proposals.get(String(args.id || ''));
  if (!proposal || proposal.tokenId !== token.id) throw new ToolError('Not found');
  return proposal;
}

/** Runs one cross-collection tool. Returns `undefined` when `name` is not one of them. */
export async function runContentTool(token: AiToken, name: string, args: Args, ctx: ToolContext) {
  if (!CONTENT_TOOL_NAMES.has(name)) return undefined;
  if (BULK_TOOLS[name]) {
    const collection = BULK_TOOLS[name];
    if (token.permissions.collections[collection].update === 'deny') throw denied('update', collection);
    return bulkUpdate(token, collection, args, ctx);
  }
  if (PUBLISH_TOOLS[name]) {
    const [publish, collection] = PUBLISH_TOOLS[name];
    return publishTools(token, publish, collection, args, ctx);
  }
  switch (name) {
    case 'validate_content':
      return validateContent(token, args);
    case 'preview_content_update':
      return previewUpdate(token, args);
    case 'get_content_history':
      return history(token, args);
    case 'get_content_version':
      return versionSnapshot(token, args);
    case 'rollback_content':
      return rollback(token, args, ctx);
    case 'list_my_proposals':
      return myProposals(token, args);
    case 'get_proposal':
      return oneProposal(token, args);
    default:
      return undefined;
  }
}
