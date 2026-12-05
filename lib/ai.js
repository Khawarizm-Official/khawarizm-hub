'use strict';
/* AI access control: tokens (hashed), a permission matrix, an approval queue and an audit log.
   Permission model per token:
     collections.<name>.read     none | published | all
     collections.<name>.create|update|delete|publish   deny | approval | allow     (approval = goes to the owner's queue first)
     collections.<name>.denyFields   fields the AI may never set
     settings.<group>            none | read | approval | write      (links, announcement, youtube; the "ai" group is never reachable)
     youtubePreview              true | false
   plus limits (requests/minute, writes/day) and an optional expiry date. */
const crypto = require('crypto'),
  S = require('./schema'),
  db = require('./db'),
  content = require('./content'),
  { fail } = require('./http'),
  { clean } = require('./validate');
const MODES = ['deny', 'approval', 'allow'],
  READ = ['none', 'published', 'all'],
  SMODES = ['none', 'read', 'approval', 'write'],
  SGROUPS = ['links', 'announcement', 'youtube'];
const now = () => new Date().toISOString(),
  today = () => now().slice(0, 10);
const sha = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
const pick = (v, list, d) => (list.includes(v) ? v : d);
const clamp = (v, lo, hi, d) => {
  const n = parseInt(v, 10);
  return isNaN(n) ? d : Math.max(lo, Math.min(hi, n));
};
function normalize(input) {
  input = input && typeof input === 'object' ? input : {};
  const out = { collections: {}, settings: {}, youtubePreview: !!input.youtubePreview };
  for (const [name, d] of Object.entries(S.collections)) {
    const c = (input.collections && input.collections[name]) || {},
      keys = d.fields.map((f) => f.k),
      canPub = d.fields.some((f) => f.k === 'published');
    out.collections[name] = {
      read: pick(c.read, READ, 'none'),
      create: d.noCreate ? 'deny' : pick(c.create, MODES, 'deny'),
      update: pick(c.update, MODES, 'deny'),
      delete: pick(c.delete, MODES, 'deny'),
      publish: canPub ? pick(c.publish, MODES, 'deny') : 'deny',
      denyFields: (Array.isArray(c.denyFields) ? c.denyFields : []).filter(
        (k) => keys.includes(k) && k !== 'published',
      ),
    };
  }
  SGROUPS.forEach((g) => {
    out.settings[g] = pick(input.settings && input.settings[g], SMODES, 'none');
  });
  return out;
}
const view = (t) => {
  const r = Object.assign({}, t);
  delete r.hash;
  return r;
};
function meta(input, t) {
  const name = String(input.name == null ? (t && t.name) || '' : input.name).trim();
  if (!name || name.length > 60)
    throw fail(422, 'validation', 'اسم التوكن مطلوب (لحد 60 حرف)', { fields: { name: 'مطلوب' } });
  const exp = String(input.expiresAt == null ? (t && t.expiresAt) || '' : input.expiresAt).trim();
  if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp))
    throw fail(422, 'validation', 'تاريخ غير صالح', { fields: { expiresAt: 'تاريخ غير صالح' } });
  const l = input.limits || (t && t.limits) || {};
  return {
    name,
    expiresAt: exp,
    limits: {
      perMinute: clamp(l.perMinute, 1, 600, 30),
      writesPerDay: clamp(l.writesPerDay, 0, 5000, 50),
    },
  };
}
async function listTokens() {
  return (await db.tokens.list()).map(view);
}
async function createToken(input) {
  const raw = 'hubmcp_' + crypto.randomBytes(32).toString('base64url');
  const t = Object.assign(
    {
      id: content.rid('tok'),
      prefix: raw.slice(0, 12),
      hash: sha(raw),
      active: true,
      createdAt: now(),
      lastUsedAt: '',
      usage: { day: '', writes: 0 },
    },
    meta(input),
    { permissions: normalize(input.permissions) },
  );
  await db.tokens.put(t);
  return { token: raw, item: view(t) };
}
async function updateToken(id, input) {
  const t = await db.tokens.get(id);
  if (!t) throw fail(404, 'not_found', 'Token not found');
  Object.assign(t, meta(input, t));
  if (input.active !== undefined) t.active = !!input.active;
  if (input.permissions) t.permissions = normalize(input.permissions);
  await db.tokens.put(t);
  return view(t);
}
async function removeToken(id) {
  if (!(await db.tokens.remove(id))) throw fail(404, 'not_found', 'Token not found');
  return { ok: true };
}
async function authenticate(raw) {
  if (!raw || !/^hubmcp_[\w-]{20,}$/.test(raw)) return null;
  const t = await db.tokens.byHash(
    sha(raw),
  ); /* exact lookup of a SHA-256 of a 256-bit random token */
  if (!t || !t.active) return null;
  if (t.expiresAt && t.expiresAt < today()) return null;
  if (!t.lastUsedAt || Date.now() - Date.parse(t.lastUsedAt) > 5 * 60 * 1000) {
    const f = await db.tokens.get(t.id);
    if (f) {
      f.lastUsedAt = now();
      await db.tokens.put(f);
      t.lastUsedAt = f.lastUsedAt;
    }
  }
  return t;
}
function toolErr(msg, extra) {
  const e = new Error(msg);
  e.tool = true;
  if (extra) Object.assign(e, extra);
  return e;
}
async function checkQuota(t) {
  const max = t.limits.writesPerDay;
  if (!max) return;
  const u = t.usage && t.usage.day === today() ? t.usage : { day: today(), writes: 0 };
  if (u.writes >= max)
    throw toolErr(
      'Daily write limit reached (' + max + '). Try again tomorrow or ask the owner to raise it.',
    );
}
async function countWrite(t) {
  const x = await db.tokens.get(t.id);
  if (!x) return;
  if (!x.usage || x.usage.day !== today()) x.usage = { day: today(), writes: 0 };
  x.usage.writes++;
  t.usage = x.usage;
  await db.tokens.put(x);
}
async function propose(t, p) {
  const pr = Object.assign(
    {
      id: content.rid('prp'),
      status: 'pending',
      createdAt: now(),
      tokenId: t.id,
      tokenName: t.name,
    },
    p,
  );
  await db.proposals.put(pr);
  return pr;
}
async function proposals() {
  return db.proposals.list(300);
}
async function decide(id, approve) {
  const p = await db.proposals.get(id);
  if (!p) throw fail(404, 'not_found', 'Proposal not found');
  if (p.status !== 'pending') throw fail(409, 'already_decided', 'Already decided');
  p.decidedAt = now();
  if (!approve) p.status = 'rejected';
  else
    try {
      if (p.kind === 'create') p.result = (await content.create(p.collection, p.payload)).id;
      else if (p.kind === 'update') await content.update(p.collection, p.targetId, p.payload);
      else if (p.kind === 'delete') await content.remove(p.collection, p.targetId);
      else if (p.kind === 'settings')
        await content.saveSettings({
          [p.group]: clean(S.settings[p.group].fields, p.payload, { partial: true }),
        });
      p.status = 'approved';
    } catch (e) {
      p.status = 'failed';
      p.error = e.message;
    }
  await db.proposals.put(p);
  return p;
}
async function audit(e) {
  await db.audit.add(Object.assign({ t: now() }, e));
}
async function auditLog() {
  return db.audit.list(500);
}
module.exports = {
  normalize,
  listTokens,
  createToken,
  updateToken,
  removeToken,
  authenticate,
  toolErr,
  checkQuota,
  countWrite,
  propose,
  proposals,
  decide,
  audit,
  auditLog,
  SGROUPS,
};
