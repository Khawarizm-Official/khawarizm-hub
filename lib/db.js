'use strict';
/* Data layer. Production: Supabase Postgres through its REST API (PostgREST) with the SERVICE-ROLE key: server only, never sent to the browser.
   No SDK, no dependencies: plain fetch. Tables + 2 SQL functions: supabase/migrations/*.sql (RLS on, no public policies).
   Without SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY: a JSON file (local dev, tests) or EPHEMERAL /tmp on Vercel (data is lost, the admin shows a red warning).
   The rest of the API only calls the high-level functions at the bottom, so storage details stay in this file. One row per item: no whole-collection rewrites. */
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const SB_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(
    /\/+$/,
    '',
  ),
  SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const remote = !!(SB_URL && SB_KEY);
const FILE =
  process.env.HUB_DATA_FILE ||
  (process.env.VERCEL
    ? path.join(os.tmpdir(), 'hub-db.json')
    : path.join(process.cwd(), '.data', 'db.json'));
const mode = remote ? 'supabase' : process.env.VERCEL ? 'ephemeral' : 'local-file';
const iso = () => new Date().toISOString();
const unsafe = (o) => {
  if (!Object.keys((o && o.eq) || {}).length && !Object.keys((o && o.lt) || {}).length)
    throw new Error('unsafe_delete');
};

/* ---- driver 1: Supabase / PostgREST ---- */
const enc = encodeURIComponent;
const filt = (eq, lt) => {
  let s = '';
  for (const k in eq || {}) s += '&' + k + '=eq.' + enc(eq[k]);
  for (const k in lt || {}) s += '&' + k + '=lt.' + enc(lt[k]);
  return s;
};
async function rest(method, p, body, prefer) {
  const h = { apikey: SB_KEY, 'Content-Type': 'application/json', Accept: 'application/json' };
  if (SB_KEY.startsWith('eyJ'))
    h.Authorization =
      'Bearer ' + SB_KEY; /* legacy JWT keys; new sb_secret_... keys go in `apikey` only */
  if (prefer) h.Prefer = prefer;
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(SB_URL + '/rest/v1/' + p, {
      method,
      headers: h,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: c.signal,
    });
    const txt = await r.text();
    if (!r.ok) throw new Error('db_' + r.status + ' ' + txt.slice(0, 300));
    return txt ? JSON.parse(txt) : null;
  } finally {
    clearTimeout(t);
  }
}
const remoteDriver = {
  async select(t, o) {
    o = o || {};
    let p = t + '?select=*' + filt(o.eq, o.lt);
    if (o.order) p += '&order=' + o.order;
    if (o.limit != null) p += '&limit=' + o.limit;
    if (o.offset) p += '&offset=' + o.offset;
    return (await rest('GET', p)) || [];
  },
  async upsert(t, row, conflict) {
    return ((await rest(
      'POST',
      t + '?on_conflict=' + conflict,
      row,
      'resolution=merge-duplicates,return=representation',
    )) || [])[0];
  },
  async insert(t, row) {
    return ((await rest('POST', t, row, 'return=representation')) || [])[0];
  },
  async delete(t, o) {
    unsafe(o);
    return (
      (await rest(
        'DELETE',
        t + '?' + filt(o.eq, o.lt).slice(1),
        undefined,
        'return=representation',
      )) || []
    );
  },
  async rpc(fn, args) {
    return rest('POST', 'rpc/' + fn, args || {});
  },
};

/* ---- driver 2: JSON file (dev / tests / ephemeral fallback) ---- */
const rd = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (_) {
    return {};
  }
};
const wr = (o) => {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(o));
};
const clone = (x) => JSON.parse(JSON.stringify(x));
const match = (r, o) =>
  Object.keys(o.eq || {}).every((k) => String(r[k]) === String(o.eq[k])) &&
  Object.keys(o.lt || {}).every((k) => r[k] < o.lt[k]);
const fileDriver = {
  async select(t, o) {
    o = o || {};
    let a = (rd()[t] || []).filter((r) => match(r, o));
    if (o.order) {
      const [c, d] = o.order.split('.');
      a = a
        .slice()
        .sort((x, y) => (x[c] > y[c] ? 1 : x[c] < y[c] ? -1 : 0) * (d === 'desc' ? -1 : 1));
    }
    a = a.slice(o.offset || 0);
    if (o.limit != null) a = a.slice(0, o.limit);
    return clone(a);
  },
  async upsert(t, row, conflict) {
    const db = rd(),
      a = db[t] || (db[t] = []),
      ks = conflict.split(','),
      i = a.findIndex((r) => ks.every((k) => r[k] === row[k]));
    if (i < 0) a.push(clone(row));
    else Object.assign(a[i], clone(row));
    wr(db);
    return clone(i < 0 ? row : a[i]);
  },
  async insert(t, row) {
    const db = rd(),
      a = db[t] || (db[t] = []),
      r = clone(row);
    if (r.id == null) r.id = a.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
    a.push(r);
    wr(db);
    return clone(r);
  },
  async delete(t, o) {
    unsafe(o);
    const db = rd(),
      a = db[t] || [],
      gone = a.filter((r) => match(r, o));
    db[t] = a.filter((r) => !match(r, o));
    wr(db);
    return clone(gone);
  },
  async rpc(fn) {
    throw new Error('rpc_unavailable_in_file_mode: ' + fn);
  },
};
const D = remote ? remoteDriver : fileDriver;

/* ---- high-level API ---- */
async function pages(t, o) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const r = await D.select(t, Object.assign({}, o, { limit: 1000, offset: off }));
    out.push(...r);
    if (r.length < 1000) return out;
  }
}
const rowOf = (col, it) => ({
  collection: col,
  id: it.id,
  published: !!it.published,
  sort_order: parseInt(it.order, 10) || 0,
  created_at: it.createdAt || iso(),
  updated_at: it.updatedAt || iso(),
  data: it,
});

/* content items (opportunities, courses, groups, activities, suggestions) */
async function list(col) {
  return (await pages('hub_items', { eq: { collection: col }, order: 'id.asc' })).map(
    (r) => r.data,
  );
}
async function get(col, id) {
  const r = await D.select('hub_items', { eq: { collection: col, id }, limit: 1 });
  return r[0] ? r[0].data : null;
}
async function put(col, it) {
  await D.upsert('hub_items', rowOf(col, it), 'collection,id');
  return it;
}
async function del(col, id) {
  return (await D.delete('hub_items', { eq: { collection: col, id } })).length > 0;
}
async function trim(col, keep) {
  const a = (await list(col)).sort((x, y) =>
    String(y.createdAt).localeCompare(String(x.createdAt)),
  );
  for (const it of a.slice(keep)) await del(col, it.id);
}

/* site settings: one row */
async function getSettings() {
  const r = await D.select('hub_settings', { eq: { key: 'main' }, limit: 1 });
  return r[0] ? r[0].value : {};
}
async function setSettings(v) {
  await D.upsert('hub_settings', { key: 'main', value: v, updated_at: iso() }, 'key');
  return v;
}

/* AI / MCP */
const tokens = {
  async list() {
    return (await pages('hub_ai_tokens', { order: 'id.asc' })).map((r) => r.data);
  },
  async get(id) {
    const r = await D.select('hub_ai_tokens', { eq: { id }, limit: 1 });
    return r[0] ? r[0].data : null;
  },
  async byHash(hash) {
    const r = await D.select('hub_ai_tokens', { eq: { hash }, limit: 1 });
    return r[0] ? r[0].data : null;
  },
  async put(t) {
    await D.upsert(
      'hub_ai_tokens',
      { id: t.id, hash: t.hash, created_at: t.createdAt || iso(), data: t },
      'id',
    );
    return t;
  },
  async remove(id) {
    return (await D.delete('hub_ai_tokens', { eq: { id } })).length > 0;
  },
};
const proposals = {
  async list(n) {
    return (await D.select('hub_ai_proposals', { order: 'created_at.desc', limit: n || 300 })).map(
      (r) => r.data,
    );
  },
  async get(id) {
    const r = await D.select('hub_ai_proposals', { eq: { id }, limit: 1 });
    return r[0] ? r[0].data : null;
  },
  async put(p) {
    await D.upsert(
      'hub_ai_proposals',
      { id: p.id, status: p.status, created_at: p.createdAt || iso(), data: p },
      'id',
    );
    return p;
  },
  async pending() {
    return (await D.select('hub_ai_proposals', { eq: { status: 'pending' } })).length;
  },
};
const audit = {
  async add(e) {
    await D.insert('hub_ai_audit', { t: e.t || iso(), data: e });
    if (Math.random() < 0.04) {
      const r = await D.select('hub_ai_audit', { order: 'id.desc', limit: 1, offset: 500 });
      if (r[0]) await D.delete('hub_ai_audit', { lt: { id: r[0].id } });
    }
  },
  async list(n) {
    return (await D.select('hub_ai_audit', { order: 'id.desc', limit: n || 500 })).map(
      (r) => r.data,
    );
  },
};

/* rate limiting: atomic SQL function on Supabase; in-memory fallback (per instance) if it is unreachable or in file mode */
const mem = new Map();
function memLimit(key, max, sec) {
  const now = Date.now(),
    h = (mem.get(key) || []).filter((t) => now - t < sec * 1000);
  h.push(now);
  mem.set(key, h);
  return h.length <= max;
}
async function rateLimit(key, max, sec) {
  if (remote) {
    try {
      return !!(await D.rpc('hub_rate_limit', { p_key: key, p_max: max, p_sec: sec }));
    } catch (_) {
      /* fall through */
    }
  }
  return memLimit(key, max, sec);
}

/* everything the public site needs, ONE round trip on Supabase */
async function publicBundle() {
  if (remote) return (await D.rpc('hub_public_bundle')) || {};
  const pub = async (c) => (await list(c)).filter((x) => x.published);
  const [settings, opportunities, courses, groups, activities] = await Promise.all([
    getSettings(),
    pub('opportunities'),
    pub('courses'),
    pub('groups'),
    pub('activities'),
  ]);
  return { settings, opportunities, courses, groups, activities };
}
async function ping() {
  await D.select('hub_settings', { eq: { key: 'main' }, limit: 1 });
  return true;
}

module.exports = {
  mode,
  remote,
  list,
  get,
  put,
  del,
  trim,
  getSettings,
  setSettings,
  tokens,
  proposals,
  audit,
  rateLimit,
  publicBundle,
  ping,
};
