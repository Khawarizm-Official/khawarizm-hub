import { AI_SETTINGS_GROUPS, ToolError, checkQuota, countWrite, propose } from '@/server/ai';
import type { AiToken, AiSettingsGroup } from '@/server/ai';
import * as content from '@/server/content/content-service';
import { cleanFields } from '@/server/content/validate';
import { latest } from '@/server/youtube';
import { settings as settingsSchema } from '@/shared/schema';
import { COLLECTION_TOOLS, describeSchema } from './tools-from-schema';
import { denied, runCollectionTool, type ToolContext } from './collection-tools';
import { runContentTool } from './content-tools';
import { runCourseTool } from './course-tools';
import { canPrepareThumbnail, canUploadThumbnail } from './thumbnail-permissions';
import {
  getThumbnailTool,
  prepareThumbnailTool,
  thumbnailToolContext,
  uploadThumbnailTool,
} from './thumbnail-tools';

type Args = Record<string, unknown>;

const today = () => new Date().toISOString().slice(0, 10);

function describePermissions(token: AiToken) {
  return {
    token: token.name,
    expiresAt: token.expiresAt || null,
    limits: token.limits,
    writesToday: token.usage && token.usage.day === today() ? token.usage.writes : 0,
    permissions: token.permissions,
  };
}

async function getSettingsTool(token: AiToken, args: Args) {
  const permissions = token.permissions;
  const readable = AI_SETTINGS_GROUPS.filter((group) => permissions.settings[group] !== 'none');
  const wanted = (args.group ? [args.group] : readable) as AiSettingsGroup[];
  const settings = await content.getSettings();
  const result: Record<string, unknown> = {};
  for (const group of wanted) {
    if (!readable.includes(group)) throw denied('read', 'settings.' + group);
    result[group] = settings[group];
  }
  return result;
}

async function updateSettingsTool(token: AiToken, args: Args, ctx: ToolContext) {
  const group = args.group as AiSettingsGroup;
  const mode = token.permissions.settings[group];
  if (!AI_SETTINGS_GROUPS.includes(group) || (mode !== 'write' && mode !== 'approval')) {
    throw denied('update', 'settings.' + group);
  }
  checkQuota(token);
  ctx.write = true;
  ctx.collection = 'settings.' + group;
  const values = cleanFields(settingsSchema[group].fields, args.values || {}, { partial: true });
  if (mode === 'approval') {
    const proposal = await propose(token, {
      kind: 'settings',
      group,
      payload: values,
      summary: 'إعدادات: ' + settingsSchema[group].label,
    });
    await countWrite(token);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: proposal.id };
  }
  await content.saveSettings({ [group]: values });
  await countWrite(token);
  return { status: 'updated', group };
}

/** Runs one MCP tool by name. Throws `ToolError` / validation errors that the handler reports. */
export async function executeTool(token: AiToken, name: string, args: Args, ctx: ToolContext) {
  if (name === 'get_schema') return describeSchema(token.permissions);
  if (name === 'get_my_permissions') return describePermissions(token);
  const collectionTool = COLLECTION_TOOLS[name];
  if (collectionTool)
    return runCollectionTool(token, collectionTool[0], collectionTool[1], args, ctx);
  const courseResult = await runCourseTool(token, name, args, ctx);
  if (courseResult !== undefined) return courseResult;
  const contentResult = await runContentTool(token, name, args, ctx);
  if (contentResult !== undefined) return contentResult;
  if (name === 'get_settings') return getSettingsTool(token, args);
  if (name === 'update_settings') return updateSettingsTool(token, args, ctx);
  if (name === 'prepare_opportunity_thumbnail') {
    if (!canPrepareThumbnail(token.permissions.collections.opportunities)) {
      throw denied('use', 'prepare_opportunity_thumbnail');
    }
    return prepareThumbnailTool(args);
  }
  if (name === 'get_opportunity_thumbnail') return getThumbnailTool(token, args);
  if (name === 'upload_opportunity_thumbnail') {
    const access = token.permissions.collections.opportunities;
    if (!canUploadThumbnail(access)) {
      throw denied('use', 'upload_opportunity_thumbnail');
    }
    checkQuota(token);
    thumbnailToolContext(ctx);
    const result = await uploadThumbnailTool(args);
    await countWrite(token);
    return result;
  }
  if (name === 'preview_youtube') {
    if (!token.permissions.youtubePreview) throw denied('use', 'preview_youtube');
    return latest(cleanFields(settingsSchema.youtube.fields, args));
  }
  throw new ToolError('Unknown tool: ' + name);
}
