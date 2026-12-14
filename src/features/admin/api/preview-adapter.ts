import {
  collectionNames,
  collections,
  settings as settingsSchema,
  type FieldDefinition,
} from '@/shared/schema';
import type { AuditEntry, Proposal, PublicAiToken } from '@/shared/types/ai';
import type { CollectionName, SettingsGroupName } from '@/shared/types/domain';
import { PRESETS } from '../lib/permission-presets';
import type { AdminItem } from './api-types';

/* In-memory demo backend used when no server is reachable (e.g. the page opened from a file), so the
   design can be reviewed. It answers the same paths as the real API; nothing is saved. */

type Body = Record<string, unknown> | undefined;

interface PreviewMemory {
  items: Record<CollectionName, AdminItem[]>;
  settings: Record<string, Record<string, unknown>>;
  tokens: PublicAiToken[];
  proposals: Proposal[];
  audit: AuditEntry[];
}

const RESPONSE_DELAY_MS = 120;
let memory: PreviewMemory | null = null;

function defaultsOf(fields: readonly FieldDefinition[]): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const field of fields) {
    defaults[field.key] =
      field.defaultValue !== undefined
        ? field.defaultValue
        : field.type === 'bool'
          ? false
          : field.type === 'lines' || field.type === 'images' || field.type === 'lessons'
            ? []
            : '';
  }
  return defaults;
}

function createMemory(): PreviewMemory {
  const now = new Date().toISOString();
  const make = (collection: CollectionName, values: Record<string, unknown>): AdminItem =>
    ({ ...defaultsOf(collections[collection].fields), ...values }) as AdminItem;
  const memoryValue: PreviewMemory = {
    items: {
      opportunities: [
        make('opportunities', {
          id: 'opp-1',
          title: '[اسم الفرصة]',
          org: '[الجهة]',
          deadline: '2026-12-31',
          deadlineStatus: 'date',
          notes: '',
          published: true,
          featured: true,
          updatedAt: now,
        }),
        make('opportunities', {
          id: 'opp-2',
          title: '[مسابقة تجريبية]',
          type: 'competition',
          deadlineStatus: 'not_announced',
          notes: '⚠️ ملاحظة: المصدر الرسمي مش موضح آخر موعد للتقديم.',
          published: false,
          updatedAt: now,
        }),
      ],
      courses: [
        make('courses', { id: 'crs-1', title: '[اسم الكورس]', published: true, updatedAt: now }),
      ],
      groups: [
        make('groups', {
          id: 'grp-1',
          title: 'جروب الورش',
          members: '[عدد]',
          published: true,
          updatedAt: now,
        }),
      ],
      activities: [
        make('activities', { id: 'act-1', title: '[اسم النشاط]', published: true, updatedAt: now }),
      ],
      suggestions: [
        make('suggestions', {
          id: 'sug-1',
          name: '[اسم]',
          text: '[نص الاقتراح هنا]',
          createdAt: now,
          updatedAt: now,
        }),
      ],
    },
    settings: {},
    tokens: [
      {
        id: 'tok-1',
        name: 'مساعد الفرص',
        prefix: 'hubmcp_a1b2c3',
        active: true,
        createdAt: now,
        lastUsedAt: now,
        expiresAt: '',
        usage: { day: now.slice(0, 10), writes: 7 },
        limits: { perMinute: 30, writesPerDay: 50 },
        permissions: PRESETS.drafts(),
      },
    ],
    proposals: [
      {
        id: 'prp-1',
        status: 'pending',
        kind: 'create',
        collection: 'opportunities',
        tokenId: 'tok-1',
        tokenName: 'مساعد الفرص',
        createdAt: now,
        summary: 'إضافة: [اسم الفرصة المقترحة]',
        payload: {
          title: '[اسم الفرصة المقترحة]',
          type: 'grant',
          org: '[الجهة]',
          applyUrl: 'https://example.com',
          published: false,
        },
      },
    ],
    audit: [
      {
        t: now,
        token: 'مساعد الفرص',
        tokenId: 'tok-1',
        tool: 'create_opportunity',
        collection: 'opportunities',
        status: 'ok',
        detail: 'created',
      },
      {
        t: now,
        token: 'مساعد الفرص',
        tokenId: 'tok-1',
        tool: 'delete_opportunity',
        collection: 'opportunities',
        status: 'denied',
        detail: 'tool not available for this token',
      },
    ],
  };
  for (const group of Object.keys(settingsSchema) as SettingsGroupName[]) {
    memoryValue.settings[group] = defaultsOf(settingsSchema[group].fields);
  }
  return memoryValue;
}

function overview(data: PreviewMemory) {
  const result: Record<string, unknown> = {
    storage: 'demo',
    youtubeChannelInEnv: false,
    collections: {} as Record<string, unknown>,
    pulse: null,
    ai: {
      enabled: !!data.settings.ai.enabled,
      tokens: data.tokens.length,
      pending: data.proposals.filter((proposal) => proposal.status === 'pending').length,
    },
  };
  for (const name of collectionNames) {
    const items = data.items[name];
    (result.collections as Record<string, unknown>)[name] = {
      total: items.length,
      published: items.filter((item) => item.published).length,
      fresh: items.filter((item) => item.status === 'new').length,
    };
  }
  return result;
}

function handleAi(data: PreviewMemory, method: string, segments: string[], body: Body) {
  const [, , resource, id, action] = segments;
  if (resource === 'tokens') {
    if (method === 'GET') {
      return {
        items: data.tokens.slice(),
        mcpUrl: location.origin + '/api/mcp',
        enabled: !!data.settings.ai.enabled,
      };
    }
    if (method === 'POST') {
      const token = {
        id: 'tok-' + Date.now().toString(36),
        prefix: 'hubmcp_demo01',
        active: true,
        createdAt: new Date().toISOString(),
        lastUsedAt: '',
        usage: { day: '', writes: 0 },
        name: body?.name,
        expiresAt: body?.expiresAt || '',
        limits: body?.limits,
        permissions: body?.permissions,
      } as PublicAiToken;
      data.tokens.unshift(token);
      return { token: 'hubmcp_DEMO_TOKEN_shown_once_0123456789abcdef', item: token };
    }
    const index = data.tokens.findIndex((token) => token.id === id);
    if (method === 'DELETE') {
      data.tokens.splice(index, 1);
      return { ok: true };
    }
    Object.assign(data.tokens[index], body);
    return data.tokens[index];
  }
  if (resource === 'proposals') {
    if (method === 'GET') return data.proposals.slice().reverse();
    const proposal = data.proposals.find((item) => item.id === id) as Proposal;
    proposal.status = action === 'approve' ? 'approved' : 'rejected';
    return proposal;
  }
  return data.audit.slice().reverse();
}

function run(method: string, path: string, body: Body) {
  const data = memory as PreviewMemory;
  const segments = path.split('/').filter(Boolean);
  const [, section, id] = segments;
  if (section === 'overview') return overview(data);
  if (section === 'settings') {
    if (method === 'PUT' && body) {
      for (const group of Object.keys(body)) Object.assign(data.settings[group], body[group]);
    }
    return data.settings;
  }
  if (section === 'youtube') {
    return {
      id: 'dQw4w9WgXcQ',
      title: '(معاينة تجريبية) عنوان آخر فيديو نزل على القناة',
      publishedAt: new Date().toISOString(),
      channelTitle: 'Khawarizm Opportunity Family',
      isShort: false,
      mode: body?.mode,
    };
  }
  if (section === 'ai') return handleAi(data, method, segments, body);

  const collection = section as CollectionName;
  const items = data.items[collection];
  if (method === 'GET') return items.slice();
  if (method === 'POST') {
    const created = {
      id: collections[collection].prefix + '-' + Date.now().toString(36),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...body,
    } as AdminItem;
    items.unshift(created);
    return created;
  }
  const index = items.findIndex((item) => item.id === id);
  if (method === 'DELETE') {
    items.splice(index, 1);
    return { ok: true };
  }
  items[index] = Object.assign(items[index], body, { updatedAt: new Date().toISOString() });
  return items[index];
}

/** Answers an admin API call from memory, after a short delay like a real network call. */
export function previewRequest(method: string, path: string, body?: Body): Promise<unknown> {
  if (!memory) memory = createMemory();
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(run(method, path, body));
      } catch (error) {
        reject(error);
      }
    }, RESPONSE_DELAY_MS);
  });
}
