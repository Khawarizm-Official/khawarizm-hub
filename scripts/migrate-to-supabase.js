'use strict';
/* One-time, idempotent copy of existing content into the current data layer (Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set).
   Source: Upstash Redis (default; UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN)  or  --file path/to/old/store.json
   Usage:  node scripts/migrate-to-supabase.js [--file .data/store.json] [--dry] [--allow-local]       Re-running is safe (upserts by id). */
const fs = require('fs'),
  path = require('path');
try {
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8')
    .split(/\r?\n/)
    .forEach((l) => {
      const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
} catch (_) {
  /* no .env */
}
const db = require('../lib/db'),
  args = process.argv.slice(2),
  dry = args.includes('--dry'),
  fi = args.indexOf('--file');
const CONTENT = ['opportunities', 'courses', 'groups', 'activities', 'suggestions'],
  KEYS = CONTENT.map((c) => 'hub:' + c).concat([
    'hub:settings',
    'hub:ai_tokens',
    'hub:ai_proposals',
    'hub:ai_audit',
  ]);
async function fromUpstash() {
  const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!U || !T)
    throw new Error(
      'No source: set UPSTASH_REDIS_REST_URL/TOKEN (or KV_REST_API_URL/TOKEN) or pass --file old-store.json',
    );
  const o = {};
  for (const k of KEYS) {
    const r = await fetch(U, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' },
      body: JSON.stringify(['GET', k]),
    });
    if (!r.ok) throw new Error('upstash_' + r.status);
    const j = await r.json();
    o[k] = j.result == null ? null : JSON.parse(j.result);
  }
  return o;
}
(async () => {
  if (db.mode !== 'supabase' && !args.includes('--allow-local'))
    throw new Error(
      'Supabase is not configured (set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY). Use --allow-local only for a rehearsal into the local file.',
    );
  const src = fi >= 0 ? JSON.parse(fs.readFileSync(args[fi + 1], 'utf8')) : await fromUpstash(),
    n = {};
  for (const c of CONTENT) {
    const a = (src['hub:' + c] || []).filter((x) => x && x.id);
    n[c] = a.length;
    if (!dry) for (const it of a) await db.put(c, it);
  }
  const st = src['hub:settings'];
  n.settings = st ? 1 : 0;
  if (st && !dry) await db.setSettings(st);
  const tk = (src['hub:ai_tokens'] || []).filter((x) => x && x.id && x.hash);
  n.ai_tokens = tk.length;
  if (!dry) for (const t of tk) await db.tokens.put(t);
  const pr = (src['hub:ai_proposals'] || []).filter((x) => x && x.id);
  n.ai_proposals = pr.length;
  if (!dry) for (const p of pr) await db.proposals.put(p);
  const au = src['hub:ai_audit'] || [];
  n.ai_audit = au.length;
  if (!dry && !(await db.audit.list(1)).length)
    for (const e of au)
      await db.audit.add(
        e,
      ); /* stored oldest -> newest; skipped if the log already has rows (append-only, so re-runs would duplicate) */
  console.log(
    (dry ? 'DRY RUN (nothing written). ' : 'Migrated into ' + db.mode + '. ') + JSON.stringify(n),
  );
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
