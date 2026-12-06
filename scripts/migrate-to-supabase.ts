/* One-time, idempotent copy of existing content into the current data layer (Supabase when
   SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set).
   Source: Upstash Redis (default; UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN)
           or --file path/to/old/store.json
   Usage:  bun run migrate [--file .data/store.json] [--dry] [--allow-local]
   Re-running is safe (upserts by id). */
import fs from 'node:fs';
import path from 'node:path';
import type { AiToken, AuditEntry, Proposal } from '@/server/ai/types';
import type { StoredItem } from '@/server/db/types';
import type { CollectionName } from '@/shared/types/domain';

const CONTENT: CollectionName[] = [
  'opportunities',
  'courses',
  'groups',
  'activities',
  'suggestions',
];
const KEYS = CONTENT.map((name) => 'hub:' + name).concat([
  'hub:settings',
  'hub:ai_tokens',
  'hub:ai_proposals',
  'hub:ai_audit',
]);

type OldStore = Record<string, unknown>;

/** The data layer reads the environment when it loads, so .env must be read first. */
function loadDotEnv(): void {
  try {
    const text = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !(match[1] in process.env)) {
        process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
      }
    }
  } catch {
    // No .env file: use the real environment.
  }
}

async function fromUpstash(): Promise<OldStore> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error(
      'No source: set UPSTASH_REDIS_REST_URL/TOKEN (or KV_REST_API_URL/TOKEN) or pass --file old-store.json',
    );
  }
  const store: OldStore = {};
  for (const key of KEYS) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(['GET', key]),
    });
    if (!response.ok) throw new Error('upstash_' + response.status);
    const json = (await response.json()) as { result: string | null };
    store[key] = json.result == null ? null : JSON.parse(json.result);
  }
  return store;
}

const withId = <T extends { id?: string }>(value: unknown): T[] =>
  ((value as T[] | null) || []).filter((item) => item && item.id);

async function main(): Promise<void> {
  loadDotEnv();
  const { db } = await import('@/server/db');
  const args = process.argv.slice(2);
  const dry = args.includes('--dry');
  const fileIndex = args.indexOf('--file');

  if (db.mode !== 'supabase' && !args.includes('--allow-local')) {
    throw new Error(
      'Supabase is not configured (set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY). Use --allow-local only for a rehearsal into the local file.',
    );
  }
  const source: OldStore =
    fileIndex >= 0 ? JSON.parse(fs.readFileSync(args[fileIndex + 1], 'utf8')) : await fromUpstash();
  const counts: Record<string, number> = {};

  for (const name of CONTENT) {
    const items = withId<StoredItem>(source['hub:' + name]);
    counts[name] = items.length;
    if (!dry) for (const item of items) await db.put(name, item);
  }
  const settings = source['hub:settings'] as Parameters<typeof db.setSettings>[0] | null;
  counts.settings = settings ? 1 : 0;
  if (settings && !dry) await db.setSettings(settings);

  const tokens = withId<AiToken>(source['hub:ai_tokens']).filter((token) => token.hash);
  counts.ai_tokens = tokens.length;
  if (!dry) for (const token of tokens) await db.tokens.put(token);

  const proposals = withId<Proposal>(source['hub:ai_proposals']);
  counts.ai_proposals = proposals.length;
  if (!dry) for (const proposal of proposals) await db.proposals.put(proposal);

  const auditEntries = (source['hub:ai_audit'] as AuditEntry[] | null) || [];
  counts.ai_audit = auditEntries.length;
  // Stored oldest -> newest; skipped when the log already has rows (append-only, so a re-run
  // would duplicate).
  if (!dry && !(await db.audit.list(1)).length) {
    for (const entry of auditEntries) await db.audit.add(entry);
  }

  const prefix = dry ? 'DRY RUN (nothing written). ' : 'Migrated into ' + db.mode + '. ';
  console.log(prefix + JSON.stringify(counts));
}

main().catch((error: Error) => {
  console.error('FAILED:', error.message);
  process.exit(1);
});
