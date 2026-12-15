import { ToolError, checkQuota, countWrite, propose } from '@/server/ai';
import type { AiToken, CollectionPermissions } from '@/server/ai';
import { clamp } from '@/server/ai/permissions';
import * as content from '@/server/content/content-service';
import type { StoredItem } from '@/server/db/types';
import { cleanFields } from '@/server/content/validate';
import { collections, type CollectionDefinition } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import type { CollectionAction } from './tools-from-schema';

/** What a tool call did, so the handler can write the audit log afterwards. */
export interface ToolContext {
  write?: boolean;
  collection?: string;
  id?: string;
  status?: string;
}

type Args = Record<string, unknown>;

const MAX_LIST_OFFSET = 1e6;
const MAX_LIST_LIMIT = 50;
const DEFAULT_LIST_LIMIT = 20;

/** `expectedVersion` from tool arguments (undefined when not sent). */
export const versionArg = (args: Args): number | undefined =>
  args.expectedVersion === undefined || args.expectedVersion === null
    ? undefined
    : Number(args.expectedVersion);

export const denied = (action: string, what: string) =>
  new ToolError(`Not allowed: ${action} on ${what} for this token.`, { denied: true });

const titleOf = (definition: CollectionDefinition, item: StoredItem) =>
  String(item[definition.titleField] || '').slice(0, 80);

/** Rejects read-only or denied fields; returns the keys that do not exist at all. */
function checkFields(
  permissions: CollectionPermissions,
  definition: CollectionDefinition,
  args: Args,
) {
  const known = new Map(definition.fields.map((field) => [field.key, field]));
  const forbidden: string[] = [];
  const unknown: string[] = [];
  for (const key of Object.keys(args)) {
    if (key === 'id' || key === 'published' || key === 'dryRun' || key === 'expectedVersion') continue;
    const field = known.get(key);
    if (!field) unknown.push(key);
    else if (field.readonly || permissions.denyFields.includes(key)) forbidden.push(key);
  }
  if (forbidden.length) {
    throw new ToolError('Not allowed to set: ' + forbidden.join(', '), { denied: true });
  }
  return unknown;
}

const preview = (value: unknown): unknown => {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text && text.length > 160 ? text.slice(0, 157) + '...' : value;
};

/** Field-by-field difference between two versions of an item (long values are shortened). */
export function diffItems(before: StoredItem, after: StoredItem) {
  const skip = new Set(['updatedAt', 'version', 'createdAt', 'publishedAt']);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changes: Array<{ field: string; from: unknown; to: unknown }> = [];
  for (const key of keys) {
    if (skip.has(key)) continue;
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changes.push({ field: key, from: preview(before[key]), to: preview(after[key]) });
    }
  }
  return changes;
}

async function readTool(
  name: CollectionName,
  action: 'list' | 'get',
  permissions: CollectionPermissions,
  args: Args,
) {
  if (permissions.read === 'none') throw denied(action, name);
  if (action === 'get') {
    const item = await content.get(name, String(args.id || ''));
    if (permissions.read === 'published' && !item.published) throw new ToolError('Not found');
    return item;
  }
  let items = await content.list(name);
  if (permissions.read === 'published') items = items.filter((item) => item.published);
  const query = String(args.q || '').toLowerCase();
  if (query) items = items.filter((item) => JSON.stringify(item).toLowerCase().includes(query));
  const offset = clamp(args.offset, 0, MAX_LIST_OFFSET, 0);
  const limit = clamp(args.limit, 1, MAX_LIST_LIMIT, DEFAULT_LIST_LIMIT);
  return { total: items.length, offset, items: items.slice(offset, offset + limit) };
}

async function deleteTool(
  token: AiToken,
  name: CollectionName,
  mode: string,
  args: Args,
  ctx: ToolContext,
) {
  const definition = collections[name];
  const current = await content.get(name, String(args.id || ''));
  ctx.id = current.id;
  const expectedVersion = versionArg(args);
  if (args.dryRun === true) {
    return {
      status: 'dry_run',
      id: current.id,
      version: content.versionOf(current),
      wouldDelete: titleOf(definition, current),
    };
  }
  checkQuota(token);
  ctx.write = true;
  ctx.collection = name;
  if (mode === 'approval') {
    const proposal = await propose(token, {
      kind: 'delete',
      collection: name,
      targetId: current.id,
      baseVersion: expectedVersion,
      summary: 'حذف: ' + titleOf(definition, current),
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id };
  }
  await content.remove(name, current.id, { by: token.name, expectedVersion });
  await countWrite(token);
  return { status: 'deleted', id: current.id };
}

interface WriteState {
  token: AiToken;
  name: CollectionName;
  definition: CollectionDefinition;
  mode: string;
  publishMode: string;
  input: Args;
  publishRequested: boolean;
  unpublishRequested: boolean;
  notes: string[];
  ctx: ToolContext;
  args: Args;
  dryRun: boolean;
}

async function createTool(state: WriteState) {
  const { token, name, definition, mode, publishMode, input, publishRequested, notes, ctx } = state;
  if (state.dryRun) {
    const valid = cleanFields(definition.fields, input);
    return { status: 'dry_run', valid: true, item: valid, notes };
  }
  checkQuota(token);
  ctx.write = true;
  ctx.collection = name;
  if (mode === 'approval') {
    const payload = cleanFields(definition.fields, {
      ...input,
      published: publishRequested && publishMode !== 'deny',
    });
    if (publishRequested && publishMode === 'deny') {
      notes.push('Saved as draft: publishing is not allowed for this token.');
    }
    const proposal = await propose(token, {
      kind: 'create',
      collection: name,
      payload,
      summary: 'إضافة: ' + titleOf(definition, payload as StoredItem),
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id, notes };
  }
  let item = await content.create(name, { ...input, published: false }, { by: token.name });
  let status = 'created';
  ctx.id = item.id;
  if (publishRequested) {
    if (publishMode === 'allow') {
      item = await content.update(name, item.id, { published: true }, { by: token.name });
      status = 'created_and_published';
    } else if (publishMode === 'approval') {
      const proposal = await propose(token, {
        kind: 'update',
        collection: name,
        targetId: item.id,
        payload: { published: true },
        summary: 'نشر: ' + titleOf(definition, item),
      });
      notes.push(`Saved as draft. Publishing waits for owner approval (proposal ${proposal.id}).`);
    } else {
      notes.push('Saved as draft: publishing is not allowed for this token.');
    }
  }
  await countWrite(token);
  return { status, item, version: content.versionOf(item), notes };
}

async function updateTool(state: WriteState, id: unknown) {
  const { token, name, definition, mode, publishMode, input, publishRequested, notes, ctx } = state;
  const current = await content.get(name, String(id || ''));
  ctx.id = current.id;
  const patch: Args = { ...input };
  if (state.unpublishRequested) patch.published = false;
  let publishNeedsApproval = false;
  if (publishRequested) {
    if (publishMode === 'allow' || (mode === 'approval' && publishMode === 'approval')) {
      patch.published = true;
    } else if (publishMode === 'approval') publishNeedsApproval = true;
    else notes.push('Publishing ignored: not allowed for this token.');
  }
  if (!Object.keys(patch).length && !publishNeedsApproval) {
    return { status: 'unchanged', version: content.versionOf(current), notes };
  }
  const expectedVersion = versionArg(state.args);
  if (state.dryRun) {
    const editable = definition.fields.filter((field) => !field.readonly);
    cleanFields(editable, patch, { partial: true });
    const { current: before, next } = await content.previewUpdate(name, current.id, patch);
    return {
      status: 'dry_run',
      id: current.id,
      version: content.versionOf(before),
      changes: diffItems(before, next),
      notes,
    };
  }
  checkQuota(token);
  ctx.write = true;
  ctx.collection = name;
  if (mode === 'approval') {
    const editable = definition.fields.filter((field) => !field.readonly);
    const payload = cleanFields(editable, patch, { partial: true });
    const proposal = await propose(token, {
      kind: 'update',
      collection: name,
      targetId: current.id,
      payload,
      baseVersion: expectedVersion,
      summary: 'تعديل: ' + titleOf(definition, current),
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id, notes };
  }
  let item = current;
  if (Object.keys(patch).length) {
    item = await content.update(name, current.id, patch, { by: token.name, expectedVersion });
  }
  if (publishNeedsApproval) {
    const proposal = await propose(token, {
      kind: 'update',
      collection: name,
      targetId: current.id,
      payload: { published: true },
      summary: 'نشر: ' + titleOf(definition, current),
    });
    notes.push(`Changes saved. Publishing waits for owner approval (proposal ${proposal.id}).`);
  }
  await countWrite(token);
  return { status: 'updated', item, version: content.versionOf(item), notes };
}

/** Runs one collection tool (list, get, create, update or delete) for a token. */
export async function runCollectionTool(
  token: AiToken,
  action: CollectionAction,
  name: CollectionName,
  args: Args,
  ctx: ToolContext,
) {
  const definition = collections[name];
  const permissions = token.permissions.collections[name];
  if (action === 'list' || action === 'get') return readTool(name, action, permissions, args);

  const mode = permissions[action];
  if (mode === 'deny' || (action === 'create' && definition.noCreate)) throw denied(action, name);
  if (action === 'delete') return deleteTool(token, name, mode, args, ctx);

  const notes: string[] = [];
  const unknown = checkFields(permissions, definition, args);
  if (unknown.length) notes.push('Ignored unknown fields: ' + unknown.join(', '));
  const hasPublished = definition.fields.some((field) => field.key === 'published');
  const input: Args = { ...args };
  delete input.published;
  delete input.id;
  delete input.dryRun;
  delete input.expectedVersion;
  const state: WriteState = {
    token,
    name,
    definition,
    mode,
    publishMode: permissions.publish,
    input,
    publishRequested: hasPublished && args.published === true,
    unpublishRequested: hasPublished && args.published === false,
    notes,
    ctx,
    args,
    dryRun: args.dryRun === true,
  };
  return action === 'create' ? createTool(state) : updateTool(state, args.id);
}
