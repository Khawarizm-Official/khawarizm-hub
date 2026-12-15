import { AI_SETTINGS_GROUPS } from '@/server/ai';
import type { CollectionPermissions, TokenPermissions } from '@/server/ai';
import { collectionNames, collections, taxonomy, type FieldDefinition } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { SERVER_INSTRUCTIONS, objectSchema, type McpTool } from './protocol';
import { canPrepareThumbnail, canUploadThumbnail } from './thumbnail-permissions';
import { contentToolDefinitions } from './content-tools';
import { LESSON_PROPERTIES, courseToolDefinitions } from './course-tools';

/* MCP tools are GENERATED from the schema and FILTERED by the token's permissions. */

const SINGULAR: Record<CollectionName, string> = {
  opportunities: 'opportunity',
  courses: 'course',
  groups: 'group',
  activities: 'activity',
  suggestions: 'suggestion',
};

export type CollectionAction = 'list' | 'get' | 'create' | 'update' | 'delete';

/** Tool name -> what it does and on which collection. */
export const COLLECTION_TOOLS: Record<string, [CollectionAction, CollectionName]> = {};
for (const name of collectionNames) {
  const singular = SINGULAR[name];
  COLLECTION_TOOLS['list_' + name] = ['list', name];
  COLLECTION_TOOLS['get_' + singular] = ['get', name];
  COLLECTION_TOOLS['create_' + singular] = ['create', name];
  COLLECTION_TOOLS['update_' + singular] = ['update', name];
  COLLECTION_TOOLS['delete_' + singular] = ['delete', name];
}

const DEFAULT_TEXT_MAX = 200;
const DEFAULT_LINE_MAX = 240;
const DEFAULT_LINES_MAX_ITEMS = 12;
const DEFAULT_IMAGES_MAX_ITEMS = 6;
const DEFAULT_NUMBER_MAX = 9999;
const LIST_MAX_LIMIT = 50;
const THUMBNAIL_BASE64_MAX_LENGTH = 11_500_000;
const FILE_PARAM = {
  type: 'object',
  properties: {
    download_url: { type: 'string' },
    file_id: { type: 'string' },
    mime_type: { type: 'string' },
    file_name: { type: 'string' },
  },
  required: ['download_url', 'file_id'],
};
const VERSION_PROPERTY = {
  type: 'integer',
  description: 'Version you read; the write is rejected with version_conflict if the item changed since.',
};
const DRY_RUN_PROPERTY = { type: 'boolean', description: 'Validate and preview without saving.' };
const IMAGE_ASPECT_PROPERTY = { type: 'string', enum: ['16:9', '1:1'] };
const IMAGE_FIT_PROPERTY = { type: 'string', enum: ['cover', 'contain'] };

/** JSON-schema property of one field. */
function fieldProperty(field: FieldDefinition) {
  const description = field.label + (field.hint ? ' - ' + field.hint : '');
  const options = field.options || {};
  switch (field.type) {
    case 'bool':
      return { type: 'boolean', description };
    case 'number':
      return {
        type: 'integer',
        minimum: field.min || 0,
        maximum: field.max || DEFAULT_NUMBER_MAX,
        description,
      };
    case 'select':
      return {
        type: 'string',
        enum: Object.keys(options),
        description:
          description +
          ' (' +
          Object.keys(options)
            .map((key) => key + '=' + options[key])
            .join(', ') +
          ')',
      };
    case 'lines':
      return {
        type: 'array',
        items: { type: 'string', maxLength: field.max || DEFAULT_LINE_MAX },
        maxItems: field.maxItems || DEFAULT_LINES_MAX_ITEMS,
        description,
      };
    case 'lessons':
      return {
        type: 'array',
        maxItems: field.maxItems || 200,
        items: {
          type: 'object',
          properties: {
            videoId: { type: 'string', description: '11-character YouTube video id (the lesson key)' },
            ...LESSON_PROPERTIES,
          },
          required: ['videoId', 'title'],
          additionalProperties: false,
        },
        description:
          description +
          ' Replaces the list, but lessons that already exist are matched by videoId and keep any field you leave out. Prefer update_course_lesson / bulk_update_lessons / reorder_course_lessons for edits. Only use real video ids.',
      };
    case 'sections':
      return {
        type: 'array',
        maxItems: field.maxItems || 40,
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string', maxLength: 120 },
            note: { type: 'string', maxLength: 300 },
          },
          required: ['id', 'title'],
          additionalProperties: false,
        },
        description: description + ' Prefer the *_course_section tools.',
      };
    case 'resources':
      return {
        type: 'array',
        maxItems: field.maxItems || 20,
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', maxLength: 120 },
            url: { type: 'string' },
            kind: { type: 'string', enum: ['link', 'pdf', 'zip', 'image', 'file', 'code'] },
          },
          required: ['title', 'url'],
          additionalProperties: false,
        },
        description: description + ' Links to hosted files; nothing is uploaded.',
      };
    case 'date':
      return { type: 'string', description: description + ' (YYYY-MM-DD or empty)' };
    case 'url':
      return { type: 'string', description: description + ' (https:// URL or empty)' };
    case 'image':
      return {
        type: 'string',
        maxLength: field.max || DEFAULT_TEXT_MAX,
        description:
          description +
          ' Storage key from upload_opportunity_thumbnail, or empty to remove. Omit on update to keep the current image. Never invent a URL.',
      };
    case 'images':
      return {
        type: 'array',
        items: { type: 'string', maxLength: field.max || DEFAULT_TEXT_MAX },
        maxItems: field.maxItems || DEFAULT_IMAGES_MAX_ITEMS,
        description:
          description +
          ' Ordered private storage keys from upload_opportunity_thumbnail. Use [] to remove all images; omit on update to preserve them. Never invent URLs.',
      };
    default:
      return { type: 'string', maxLength: field.max || DEFAULT_TEXT_MAX, description };
  }
}

/** The fields this token may write: not read-only, not denied, and "published" only if allowed. */
function writableProperties(collection: CollectionName, permissions: CollectionPermissions) {
  const properties: Record<string, unknown> = {};
  for (const field of collections[collection].fields) {
    if (field.readonly || permissions.denyFields.includes(field.key)) continue;
    if (field.key === 'published' && permissions.publish === 'deny') continue;
    properties[field.key] = fieldProperty(field);
  }
  return properties;
}

const approvalNote = (mode: string) =>
  mode === 'approval' ? ' Goes to the owner approval queue before it takes effect.' : '';

function publishNote(mode: string): string {
  if (mode === 'allow') return ' You may set published=true.';
  if (mode === 'approval') return ' Publishing needs owner approval.';
  return ' Items are saved as drafts (publishing is not allowed).';
}

function collectionTools(name: CollectionName, permissions: CollectionPermissions): McpTool[] {
  const definition = collections[name];
  const singular = SINGULAR[name];
  const hasPublished = definition.fields.some((field) => field.key === 'published');
  const publishInfo = hasPublished ? publishNote(permissions.publish) : '';
  const tools: McpTool[] = [];
  if (permissions.read !== 'none') {
    tools.push({
      name: 'list_' + name,
      description: `List ${definition.label} (you can read: ${permissions.read}). Use q to search.`,
      inputSchema: objectSchema({
        q: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: LIST_MAX_LIMIT },
        offset: { type: 'integer', minimum: 0 },
      }),
    });
    tools.push({
      name: 'get_' + singular,
      description: `Get one ${singular} by id.`,
      inputSchema: objectSchema({ id: { type: 'string' } }, ['id']),
    });
  }
  if (permissions.create !== 'deny' && !definition.noCreate) {
    const required = definition.fields
      .filter((f) => f.required && !f.readonly && !permissions.denyFields.includes(f.key))
      .map((f) => f.key);
    tools.push({
      name: 'create_' + singular,
      description: `Create a ${singular}.${approvalNote(permissions.create)}${publishInfo}`,
      inputSchema: objectSchema(
        { ...writableProperties(name, permissions), dryRun: DRY_RUN_PROPERTY },
        required,
      ),
    });
  }
  if (permissions.update !== 'deny') {
    tools.push({
      name: 'update_' + singular,
      description: `Update fields of a ${singular} (send only what changes).${approvalNote(permissions.update)}${publishInfo}`,
      inputSchema: objectSchema(
        {
          id: { type: 'string' },
          ...writableProperties(name, permissions),
          expectedVersion: VERSION_PROPERTY,
          dryRun: DRY_RUN_PROPERTY,
        },
        ['id'],
      ),
    });
  }
  if (permissions.delete !== 'deny') {
    tools.push({
      name: 'delete_' + singular,
      description: `Delete a ${singular}. The last saved version stays in get_content_history.${approvalNote(permissions.delete)}`,
      inputSchema: objectSchema(
        { id: { type: 'string' }, expectedVersion: VERSION_PROPERTY, dryRun: DRY_RUN_PROPERTY },
        ['id'],
      ),
    });
  }
  return tools;
}

function settingsTools(permissions: TokenPermissions): McpTool[] {
  const readable = AI_SETTINGS_GROUPS.filter((group) => permissions.settings[group] !== 'none');
  const writable = AI_SETTINGS_GROUPS.filter(
    (group) =>
      permissions.settings[group] === 'write' || permissions.settings[group] === 'approval',
  );
  const tools: McpTool[] = [];
  if (readable.length) {
    tools.push({
      name: 'get_settings',
      description: 'Read site settings groups: ' + readable.join(', ') + '.',
      inputSchema: objectSchema({ group: { type: 'string', enum: readable } }),
    });
  }
  if (writable.length) {
    tools.push({
      name: 'update_settings',
      description: `Update a settings group (${writable.join(', ')}). Some groups need approval.`,
      inputSchema: objectSchema(
        {
          group: { type: 'string', enum: writable },
          values: {
            type: 'object',
            description: 'Partial values; keys per group, see get_schema.',
          },
        },
        ['group', 'values'],
      ),
    });
  }
  return tools;
}

const READ_ONLY_TOOLS = new Set([
  'validate_content',
  'preview_content_update',
  'preview_youtube_playlist',
  'get_schema',
  'get_my_permissions',
  'get_settings',
  'prepare_opportunity_thumbnail',
]);

/** Adds the MCP hints: reads are read-only, deletes are destructive, updates are idempotent. */
function withAnnotations(tool: McpTool): McpTool {
  const { name } = tool;
  const readOnly =
    READ_ONLY_TOOLS.has(name) ||
    name.startsWith('list_') ||
    name.startsWith('get_') ||
    name === 'preview_youtube';
  const destructive = name.startsWith('delete_') || name === 'rollback_content';
  const title = name.replace(/_/g, ' ');
  return {
    ...tool,
    title,
    annotations: {
      title,
      readOnlyHint: readOnly,
      destructiveHint: readOnly ? false : destructive,
      idempotentHint:
        readOnly ||
        name.startsWith('update_') ||
        name.startsWith('delete_') ||
        name.startsWith('publish_') ||
        name.startsWith('unpublish_') ||
        name.startsWith('reorder_'),
      openWorldHint:
        name === 'preview_youtube' ||
        name === 'upload_opportunity_thumbnail' ||
        name.includes('youtube'),
    },
  };
}

/** Every tool this token may see (with MCP hints). Each call re-checks permissions on the server as well. */
export function buildTools(permissions: TokenPermissions): McpTool[] {
  return buildToolList(permissions).map(withAnnotations);
}

function buildToolList(permissions: TokenPermissions): McpTool[] {
  const tools: McpTool[] = [
    {
      name: 'get_schema',
      description:
        'Fields, allowed values and limits for the content you may write, plus the content rules. Call this first.',
      inputSchema: objectSchema({}),
    },
    {
      name: 'get_my_permissions',
      description: 'What this token may do (per content type) and the remaining daily write quota.',
      inputSchema: objectSchema({}),
    },
  ];
  const opportunityAccess = permissions.collections.opportunities;
  const canReadOpportunities = opportunityAccess.read !== 'none';
  const canPrepareOpportunityThumbnail = canPrepareThumbnail(opportunityAccess);
  const canUploadOpportunityThumbnail = canUploadThumbnail(opportunityAccess);
  if (canPrepareOpportunityThumbnail) {
    tools.push({
      name: 'prepare_opportunity_thumbnail',
      description:
        'Prepare an opportunity image before attaching it. Accepts a base64 image or data URL, crops it to 16:9 (1200x675) or 1:1 (1080x1080), and compresses it to WebP. Pass the returned image_base64 to upload_opportunity_thumbnail. Not needed when you have the file: call upload_opportunity_thumbnail with it directly.',
      inputSchema: objectSchema(
        {
          image_base64: {
            type: 'string',
            maxLength: THUMBNAIL_BASE64_MAX_LENGTH,
            description: 'Raw image bytes encoded as base64, or a data:image/... URL.',
          },
          aspect: IMAGE_ASPECT_PROPERTY,
          fit: IMAGE_FIT_PROPERTY,
        },
        ['image_base64'],
      ),
    });
  }
  if (canReadOpportunities) {
    tools.push({
      name: 'get_opportunity_thumbnail',
      description:
        'Get the thumbnail and gallery storage keys of one opportunity plus their public media paths. All images are optional.',
      inputSchema: objectSchema({ id: { type: 'string' } }, ['id']),
    });
  }
  if (canUploadOpportunityThumbnail) {
    tools.push({
      name: 'upload_opportunity_thumbnail',
      description:
        'Upload an opportunity image and get a storage key. If the image is a file in this chat (attached or generated), pass it as "image"; never convert it to base64. Use aspect "16:9" for thumbnail and "1:1" for additional gallery images. fit "contain" (default for files) keeps the whole design; "cover" crops to fill.',
      inputSchema: objectSchema({
        image: FILE_PARAM,
        image_base64: {
          type: 'string',
          maxLength: THUMBNAIL_BASE64_MAX_LENGTH,
          description:
            'The image_base64 returned by prepare_opportunity_thumbnail, or a raw base64 image.',
        },
        aspect: IMAGE_ASPECT_PROPERTY,
        fit: IMAGE_FIT_PROPERTY,
      }),
      _meta: { 'openai/fileParams': ['image'] },
    });
  }
  for (const name of collectionNames) {
    tools.push(...collectionTools(name, permissions.collections[name]));
  }
  const courseAccess = permissions.collections.courses;
  tools.push(
    ...courseToolDefinitions(
      courseAccess.read !== 'none',
      courseAccess.update !== 'deny',
      approvalNote(courseAccess.update),
    ),
    ...contentToolDefinitions(permissions.collections),
  );
  tools.push(...settingsTools(permissions));
  if (permissions.youtubePreview) {
    tools.push({
      name: 'preview_youtube',
      description:
        'Preview which YouTube video the home card would show for a configuration (does not save).',
      inputSchema: objectSchema({
        mode: { type: 'string', enum: ['latest', 'pinned'] },
        channel: { type: 'string' },
        pinned: { type: 'string' },
        hideShorts: { type: 'boolean' },
      }),
    });
  }
  return tools;
}

/** The `get_schema` answer, limited to what the token may read or write. */
export function describeSchema(permissions: TokenPermissions) {
  const described: Record<string, unknown> = {};
  for (const name of collectionNames) {
    const access = permissions.collections[name];
    if (access.read === 'none' && access.create === 'deny' && access.update === 'deny') continue;
    described[name] = {
      label: collections[name].label,
      fields: collections[name].fields
        .filter(
          (field) =>
            !access.denyFields.includes(field.key) &&
            !(field.key === 'published' && access.publish === 'deny'),
        )
        .map((field) => ({
          key: field.key,
          label: field.label,
          type: field.type,
          required: !!field.required,
          readonly: !!field.readonly,
          options: field.options || undefined,
          max: field.max,
          maxItems: field.maxItems,
          hint: field.hint,
        })),
    };
  }
  return {
    collections: described,
    taxonomy: {
      types: Object.fromEntries(Object.entries(taxonomy.types).map(([k, v]) => [k, v.label])),
      typesEn: Object.fromEntries(Object.entries(taxonomy.types).map(([k, v]) => [k, v.labelEn])),
      statuses: taxonomy.statuses,
      deadlineStatuses: taxonomy.deadlineStatuses,
      countries: taxonomy.countries,
      funding: taxonomy.funding,
    },
    lessonSchema: {
      key: 'videoId (11-character YouTube id, never changes)',
      fields: Object.fromEntries(
        Object.entries(LESSON_PROPERTIES).map(([key, value]) => [key, value]),
      ),
      sections: 'Optional course sections {id, title, note}; lesson.sectionId points at one.',
    },
    richText: {
      lessonDescription: 'Markdown',
      supported: [
        'headings (#, ##, ###)',
        'paragraphs and line breaks',
        'bullet and numbered lists',
        'tables (| a | b |)',
        'links [text](https://...)',
        'bold, italic, inline code',
        'blockquotes',
        'fenced code blocks with a language tag',
      ],
      direction: 'Arabic text is right-to-left; code blocks are always left-to-right.',
      codeHighlighting: 'Code blocks are monospaced and tagged with their language; no token colouring.',
      mediaAndFiles: 'Add links in resources[] (kind link|pdf|zip|image|file|code). Course and lesson files are not uploaded through MCP.',
    },
    approvals: {
      allow: 'Applied immediately.',
      approval: 'Saved as a proposal (status pending_approval + proposalId). Track it with list_my_proposals / get_proposal.',
      deny: 'Rejected with error.code = forbidden.',
      publishing: 'Publishing follows the separate publish permission. Content updates never publish by themselves.',
      settingsGroups: 'links, announcement and youtube settings follow get_my_permissions.settings (read, approval or write).',
    },
    rules: SERVER_INSTRUCTIONS,
  };
}
