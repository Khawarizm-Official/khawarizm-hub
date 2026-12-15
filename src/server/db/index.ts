import os from 'node:os';
import path from 'node:path';
import type { AiToken, AuditEntry, Proposal } from '@/server/ai/types';
import { env } from '@/server/config/env';
import type { CollectionName } from '@/shared/types/domain';
import { createFileDriver } from './file-driver';
import { createPulseStore } from './pulse';
import { createSupabaseDriver } from './supabase-driver';
import type {
  DbDriver,
  RawPublicBundle,
  Row,
  SelectOptions,
  SettingsPatch,
  StoredItem,
} from './types';

/* Data layer. Production: Supabase Postgres through its REST API with the service-role key.
   Without SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY: a JSON file (local dev, tests) or EPHEMERAL
   /tmp on Vercel (data is lost, the admin shows a red warning).
   The rest of the app only calls the high-level functions below. One row per item. */

const PAGE_SIZE = 1000;
const DEFAULT_PROPOSAL_LIMIT = 300;
const DEFAULT_AUDIT_LIMIT = 500;
const AUDIT_KEEP_ROWS = 500;
const AUDIT_TRIM_PROBABILITY = 0.04;
const SETTINGS_KEY = 'main';

const remote = !!(env.supabaseUrl && env.supabaseKey);
const dataFile =
  env.dataFile ||
  (env.isVercel
    ? path.join(os.tmpdir(), 'hub-db.json')
    : path.join(process.cwd(), '.data', 'db.json'));
const mode: 'supabase' | 'ephemeral' | 'local-file' = remote
  ? 'supabase'
  : env.isVercel
    ? 'ephemeral'
    : 'local-file';

const driver: DbDriver = remote
  ? createSupabaseDriver(env.supabaseUrl, env.supabaseKey)
  : createFileDriver(dataFile);

const iso = () => new Date().toISOString();

async function selectAllPages(table: string, options: SelectOptions): Promise<Row[]> {
  const all: Row[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await driver.select(table, { ...options, limit: PAGE_SIZE, offset });
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

function toItemRow(collection: string, item: StoredItem): Row {
  return {
    collection,
    id: item.id,
    published: !!item.published,
    sort_order: parseInt(String(item.order), 10) || 0,
    created_at: item.createdAt || iso(),
    updated_at: item.updatedAt || iso(),
    data: item,
  };
}

const dataOf = <T>(row: Row): T => row.data as T;

/* ---- content items (opportunities, courses, groups, activities, suggestions) ---- */

async function list(collection: CollectionName): Promise<StoredItem[]> {
  const rows = await selectAllPages('hub_items', { eq: { collection }, order: 'id.asc' });
  return rows.map((row) => dataOf<StoredItem>(row));
}

async function get(collection: CollectionName, id: string): Promise<StoredItem | null> {
  const rows = await driver.select('hub_items', { eq: { collection, id }, limit: 1 });
  return rows[0] ? dataOf<StoredItem>(rows[0]) : null;
}

async function put(collection: CollectionName, item: StoredItem): Promise<StoredItem> {
  await driver.upsert('hub_items', toItemRow(collection, item), 'collection,id');
  return item;
}

async function del(collection: CollectionName, id: string): Promise<boolean> {
  const removed = await driver.delete('hub_items', { eq: { collection, id } });
  return removed.length > 0;
}

/** Keeps only the `keep` most recently created items of a collection (spam cap). */
async function trim(collection: CollectionName, keep: number): Promise<void> {
  const items = (await list(collection)).sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
  for (const item of items.slice(keep)) await del(collection, item.id);
}

/* ---- version history: one snapshot per save, kept in `hub_items` under the pseudo-collection
   `history:<itemId>` (no extra table to migrate). Only the newest HISTORY_KEEP are kept. ---- */

const HISTORY_KEEP = 20;
const historyCollection = (itemId: string) => 'history:' + itemId;
const historyId = (version: number) => 'v' + String(version).padStart(6, '0');

export interface HistoryEntry {
  id: string;
  itemId: string;
  collection: CollectionName;
  version: number;
  at: string;
  by: string;
  action: 'create' | 'update' | 'delete' | 'rollback' | 'baseline';
  /** The whole item as it was saved at this version. */
  snapshot: StoredItem;
}

const history = {
  async add(entry: Omit<HistoryEntry, 'id'>): Promise<void> {
    const collection = historyCollection(entry.itemId);
    const id = historyId(entry.version);
    await driver.upsert(
      'hub_items',
      {
        collection,
        id,
        published: false,
        sort_order: entry.version,
        created_at: entry.at,
        updated_at: entry.at,
        data: { ...entry, id },
      },
      'collection,id',
    );
    const rows = await driver.select('hub_items', {
      columns: 'id',
      eq: { collection },
      order: 'id.desc',
      limit: HISTORY_KEEP + 5,
    });
    for (const row of rows.slice(HISTORY_KEEP)) {
      await driver.delete('hub_items', { eq: { collection, id: String(row.id) } });
    }
  },
  /** Newest first. */
  async list(itemId: string): Promise<HistoryEntry[]> {
    const rows = await driver.select('hub_items', {
      eq: { collection: historyCollection(itemId) },
      order: 'id.desc',
      limit: HISTORY_KEEP,
    });
    return rows.map((row) => dataOf<HistoryEntry>(row));
  },
  async get(itemId: string, version: number): Promise<HistoryEntry | null> {
    const rows = await driver.select('hub_items', {
      eq: { collection: historyCollection(itemId), id: historyId(version) },
      limit: 1,
    });
    return rows[0] ? dataOf<HistoryEntry>(rows[0]) : null;
  },
};

/* ---- site settings: one row ---- */

async function getSettings(): Promise<SettingsPatch> {
  const rows = await driver.select('hub_settings', { eq: { key: SETTINGS_KEY }, limit: 1 });
  return rows[0] ? (rows[0].value as SettingsPatch) : {};
}

async function setSettings<T extends SettingsPatch>(value: T): Promise<T> {
  await driver.upsert('hub_settings', { key: SETTINGS_KEY, value, updated_at: iso() }, 'key');
  return value;
}

/* ---- AI / MCP ---- */

const tokens = {
  async list(): Promise<AiToken[]> {
    const rows = await selectAllPages('hub_ai_tokens', { order: 'id.asc' });
    return rows.map((row) => dataOf<AiToken>(row));
  },
  async get(id: string): Promise<AiToken | null> {
    const rows = await driver.select('hub_ai_tokens', { eq: { id }, limit: 1 });
    return rows[0] ? dataOf<AiToken>(rows[0]) : null;
  },
  async byHash(hash: string): Promise<AiToken | null> {
    const rows = await driver.select('hub_ai_tokens', { eq: { hash }, limit: 1 });
    return rows[0] ? dataOf<AiToken>(rows[0]) : null;
  },
  async put(token: AiToken): Promise<AiToken> {
    await driver.upsert(
      'hub_ai_tokens',
      { id: token.id, hash: token.hash, created_at: token.createdAt || iso(), data: token },
      'id',
    );
    return token;
  },
  async remove(id: string): Promise<boolean> {
    return (await driver.delete('hub_ai_tokens', { eq: { id } })).length > 0;
  },
};

const proposals = {
  async list(limit?: number): Promise<Proposal[]> {
    const rows = await driver.select('hub_ai_proposals', {
      order: 'created_at.desc',
      limit: limit || DEFAULT_PROPOSAL_LIMIT,
    });
    return rows.map((row) => dataOf<Proposal>(row));
  },
  async get(id: string): Promise<Proposal | null> {
    const rows = await driver.select('hub_ai_proposals', { eq: { id }, limit: 1 });
    return rows[0] ? dataOf<Proposal>(rows[0]) : null;
  },
  async put(proposal: Proposal): Promise<Proposal> {
    await driver.upsert(
      'hub_ai_proposals',
      {
        id: proposal.id,
        status: proposal.status,
        created_at: proposal.createdAt || iso(),
        data: proposal,
      },
      'id',
    );
    return proposal;
  },
  async pending(): Promise<number> {
    return (await driver.select('hub_ai_proposals', { columns: 'id', eq: { status: 'pending' } }))
      .length;
  },
};

/* ---- OAuth authorization codes: hashed, one-time and short lived ---- */

const oauthCodes = {
  async put(hash: string, expiresAt: number): Promise<void> {
    await driver.upsert(
      'hub_oauth_codes',
      { hash, expires_at: expiresAt, created_at: iso() },
      'hash',
    );
    // Cheap, probabilistic cleanup so expired rows do not pile up.
    if (Math.random() < 0.05) {
      try {
        await driver.delete('hub_oauth_codes', { lt: { expires_at: Date.now() } });
      } catch {
        // Cleanup is best effort; an expired row can never be exchanged.
      }
    }
  },
  /** Atomically claims a code: `true` only for the first exchange and only while unexpired. */
  async consume(hash: string): Promise<boolean> {
    const removed = await driver.delete('hub_oauth_codes', { eq: { hash } });
    const row = removed[0];
    return !!row && Number(row.expires_at) > Date.now();
  },
};

const audit = {
  async add(entry: AuditEntry): Promise<void> {
    await driver.insert('hub_ai_audit', { t: entry.t || iso(), data: entry });
    if (Math.random() < AUDIT_TRIM_PROBABILITY) {
      const [oldest] = await driver.select('hub_ai_audit', {
        order: 'id.desc',
        limit: 1,
        offset: AUDIT_KEEP_ROWS,
      });
      if (oldest) await driver.delete('hub_ai_audit', { lt: { id: oldest.id as number } });
    }
  },
  async list(limit?: number): Promise<AuditEntry[]> {
    const rows = await driver.select('hub_ai_audit', {
      order: 'id.desc',
      limit: limit || DEFAULT_AUDIT_LIMIT,
    });
    return rows.map((row) => dataOf<AuditEntry>(row));
  },
};

/* ---- rate limiting: atomic SQL function on Supabase; in-memory (per instance) otherwise ---- */

const memoryHits = new Map<string, number[]>();

function memoryRateLimit(key: string, max: number, seconds: number): boolean {
  const now = Date.now();
  const hits = (memoryHits.get(key) || []).filter((time) => now - time < seconds * 1000);
  hits.push(now);
  memoryHits.set(key, hits);
  return hits.length <= max;
}

/** Counts one hit for `key`; `false` means the limit of `max` hits per `seconds` is exceeded. */
async function rateLimit(key: string, max: number, seconds: number): Promise<boolean> {
  if (remote) {
    try {
      return !!(await driver.rpc('hub_rate_limit', { p_key: key, p_max: max, p_sec: seconds }));
    } catch {
      // Fall back to the in-memory counter when the SQL function is unreachable.
    }
  }
  return memoryRateLimit(key, max, seconds);
}

/* ---- everything the public site needs, ONE round trip on Supabase ---- */

async function publicBundle(): Promise<RawPublicBundle> {
  if (remote)
    return ((await driver.rpc('hub_public_bundle')) as RawPublicBundle | null) || emptyBundle();
  const published = async (collection: CollectionName) =>
    (await list(collection)).filter((item) => item.published);
  const [settings, opportunities, courses, groups, activities] = await Promise.all([
    getSettings(),
    published('opportunities'),
    published('courses'),
    published('groups'),
    published('activities'),
  ]);
  return { settings, opportunities, courses, groups, activities };
}

function emptyBundle(): RawPublicBundle {
  return { settings: {}, opportunities: [], courses: [], groups: [], activities: [] };
}

/* ---- dashboard counts: ONE light query (no item bodies) instead of 5 full table scans ---- */

export interface CollectionCounts {
  total: number;
  published: number;
  /** Items whose status is `new` (the suggestions inbox). */
  fresh: number;
}

async function collectionCounts(): Promise<Record<string, CollectionCounts>> {
  const rows = await selectAllPages('hub_items', {
    columns: 'collection,published,status:data->>status',
    order: 'id.asc',
  });
  const counts: Record<string, CollectionCounts> = {};
  for (const row of rows) {
    if (String(row.collection).startsWith('history:')) continue;
    const bucket = (counts[String(row.collection)] ||= { total: 0, published: 0, fresh: 0 });
    // Supabase returns the aliased `status`; the JSON file returns the whole row.
    const status = row.status ?? (row.data as { status?: unknown } | undefined)?.status;
    bucket.total++;
    if (row.published) bucket.published++;
    if (status === 'new') bucket.fresh++;
  }
  return counts;
}

async function ping(): Promise<true> {
  await driver.select('hub_settings', { eq: { key: SETTINGS_KEY }, limit: 1 });
  return true;
}

const pulse = createPulseStore(driver, remote);

export const db = {
  mode,
  remote,
  list,
  get,
  put,
  del,
  trim,
  history,
  getSettings,
  setSettings,
  tokens,
  proposals,
  audit,
  oauthCodes,
  rateLimit,
  publicBundle,
  collectionCounts,
  pulse,
  ping,
};
