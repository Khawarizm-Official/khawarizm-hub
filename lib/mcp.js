'use strict';
/* MCP server (Streamable HTTP, stateless, JSON responses) at POST /api/mcp. Auth: "Authorization: Bearer hubmcp_..." (token made in /admin -> AI).
   Tools are generated from shared/schema.js and FILTERED by the token's permissions; every call re-checks permissions server-side. */
const S = require('./schema'),
  content = require('./content'),
  ai = require('./ai'),
  yt = require('./youtube'),
  db = require('./db');
const { fail, readBody, send } = require('./http'),
  { clean } = require('./validate');
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'],
  COLS = Object.keys(S.collections),
  SG = ai.SGROUPS;
const SING = {
  opportunities: 'opportunity',
  courses: 'course',
  groups: 'group',
  activities: 'activity',
  suggestions: 'suggestion',
};
const NAMES = {};
COLS.forEach((c) => {
  const s = SING[c];
  NAMES['list_' + c] = ['list', c];
  NAMES['get_' + s] = ['get', c];
  NAMES['create_' + s] = ['create', c];
  NAMES['update_' + s] = ['update', c];
  NAMES['delete_' + s] = ['delete', c];
});
const INSTRUCTIONS = [
  'You manage content for Khawarizm Hub (مجتمع خوارزم), an Arabic community site that lists free scholarships, competitions, courses and workshops.',
  'Call get_schema first. Before creating an opportunity, search with list_opportunities (q) to avoid duplicates.',
  'Never invent facts: leave a field empty when the source does not state it. Always fill the official apply link (applyUrl) from the original announcement.',
  'Write Arabic copy (clear, friendly). Dates are YYYY-MM-DD. Publishing may be restricted: unpublished items are drafts that the owner reviews, and some changes wait in an approval queue.',
].join('\n');
const rpcOk = (id, result) => ({ jsonrpc: '2.0', id, result }),
  rpcErr = (id, code, message) => ({
    jsonrpc: '2.0',
    id: id == null ? null : id,
    error: { code, message },
  });
const clamp = (v, lo, hi, d) => {
  const n = parseInt(v, 10);
  return isNaN(n) ? d : Math.max(lo, Math.min(hi, n));
};
function prop(f) {
  const d = f.label + (f.hint ? ' - ' + f.hint : '');
  switch (f.type) {
    case 'bool':
      return { type: 'boolean', description: d };
    case 'number':
      return { type: 'integer', minimum: f.min || 0, maximum: f.max || 9999, description: d };
    case 'select':
      return {
        type: 'string',
        enum: Object.keys(f.options),
        description:
          d +
          ' (' +
          Object.keys(f.options)
            .map((k) => k + '=' + f.options[k])
            .join(', ') +
          ')',
      };
    case 'lines':
      return {
        type: 'array',
        items: { type: 'string', maxLength: f.max || 240 },
        maxItems: f.maxItems || 12,
        description: d,
      };
    case 'date':
      return { type: 'string', description: d + ' (YYYY-MM-DD or empty)' };
    case 'url':
      return { type: 'string', description: d + ' (https:// URL or empty)' };
    default:
      return { type: 'string', maxLength: f.max || 200, description: d };
  }
}
function fieldProps(col, c) {
  const o = {};
  S.collections[col].fields.forEach((f) => {
    if (f.readonly && f.k !== 'status') return;
    if (f.readonly) return;
    if (c.denyFields.includes(f.k)) return;
    if (f.k === 'published' && c.publish === 'deny') return;
    o[f.k] = prop(f);
  });
  return o;
}
const obj = (properties, required) => ({
  type: 'object',
  properties,
  required: required || [],
  additionalProperties: false,
});
function tools(p) {
  const out = [
    {
      name: 'get_schema',
      description:
        'Fields, allowed values and limits for the content you may write, plus the content rules. Call this first.',
      inputSchema: obj({}),
    },
    {
      name: 'get_my_permissions',
      description: 'What this token may do (per content type) and the remaining daily write quota.',
      inputSchema: obj({}),
    },
  ];
  COLS.forEach((col) => {
    const d = S.collections[col],
      c = p.collections[col],
      s = SING[col],
      ap = (x) =>
        x === 'approval' ? ' Goes to the owner approval queue before it takes effect.' : '';
    const pubNote =
      c.publish === 'allow'
        ? ' You may set published=true.'
        : c.publish === 'approval'
          ? ' Publishing needs owner approval.'
          : ' Items are saved as drafts (publishing is not allowed).';
    if (c.read !== 'none') {
      out.push({
        name: 'list_' + col,
        description: 'List ' + d.label + ' (you can read: ' + c.read + '). Use q to search.',
        inputSchema: obj({
          q: { type: 'string' },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
          offset: { type: 'integer', minimum: 0 },
        }),
      });
      out.push({
        name: 'get_' + s,
        description: 'Get one ' + s + ' by id.',
        inputSchema: obj({ id: { type: 'string' } }, ['id']),
      });
    }
    if (c.create !== 'deny' && !d.noCreate)
      out.push({
        name: 'create_' + s,
        description:
          'Create a ' +
          s +
          '.' +
          ap(c.create) +
          (d.fields.some((f) => f.k === 'published') ? pubNote : ''),
        inputSchema: obj(
          fieldProps(col, c),
          d.fields
            .filter((f) => f.required && !f.readonly && !c.denyFields.includes(f.k))
            .map((f) => f.k),
        ),
      });
    if (c.update !== 'deny')
      out.push({
        name: 'update_' + s,
        description:
          'Update fields of a ' +
          s +
          ' (send only what changes).' +
          ap(c.update) +
          (d.fields.some((f) => f.k === 'published') ? pubNote : ''),
        inputSchema: obj(Object.assign({ id: { type: 'string' } }, fieldProps(col, c)), ['id']),
      });
    if (c.delete !== 'deny')
      out.push({
        name: 'delete_' + s,
        description: 'Delete a ' + s + ' permanently.' + ap(c.delete),
        inputSchema: obj({ id: { type: 'string' } }, ['id']),
      });
  });
  const rd = SG.filter((g) => p.settings[g] !== 'none'),
    wr = SG.filter((g) => p.settings[g] === 'write' || p.settings[g] === 'approval');
  if (rd.length)
    out.push({
      name: 'get_settings',
      description: 'Read site settings groups: ' + rd.join(', ') + '.',
      inputSchema: obj({ group: { type: 'string', enum: rd } }),
    });
  if (wr.length)
    out.push({
      name: 'update_settings',
      description: 'Update a settings group (' + wr.join(', ') + '). Some groups need approval.',
      inputSchema: obj(
        {
          group: { type: 'string', enum: wr },
          values: {
            type: 'object',
            description: 'Partial values; keys per group, see get_schema.',
          },
        },
        ['group', 'values'],
      ),
    });
  if (p.youtubePreview)
    out.push({
      name: 'preview_youtube',
      description:
        'Preview which YouTube video the home card would show for a configuration (does not save).',
      inputSchema: obj({
        mode: { type: 'string', enum: ['latest', 'pinned'] },
        channel: { type: 'string' },
        pinned: { type: 'string' },
        hideShorts: { type: 'boolean' },
      }),
    });
  return out;
}
function schemaFor(p) {
  const cols = {};
  COLS.forEach((col) => {
    const c = p.collections[col];
    if (c.read === 'none' && c.create === 'deny' && c.update === 'deny') return;
    cols[col] = {
      label: S.collections[col].label,
      fields: S.collections[col].fields
        .filter(
          (f) => !c.denyFields.includes(f.k) && !(f.k === 'published' && c.publish === 'deny'),
        )
        .map((f) => ({
          key: f.k,
          label: f.label,
          type: f.type,
          required: !!f.required,
          readonly: !!f.readonly,
          options: f.options || undefined,
          max: f.max,
          hint: f.hint,
        })),
    };
  });
  return {
    collections: cols,
    taxonomy: {
      types: Object.fromEntries(Object.entries(S.taxonomy.types).map(([k, v]) => [k, v.label])),
      statuses: S.taxonomy.statuses,
      countries: S.taxonomy.countries,
      funding: S.taxonomy.funding,
    },
    rules: INSTRUCTIONS.split('\n'),
  };
}
const denied = (act, what) =>
  ai.toolErr('Not allowed: ' + act + ' on ' + what + ' for this token.', { denied: true });
function checkFields(c, d, a) {
  const known = new Map(d.fields.map((f) => [f.k, f])),
    bad = [],
    unknown = [];
  Object.keys(a).forEach((k) => {
    if (k === 'id' || k === 'published') return;
    const f = known.get(k);
    if (!f) unknown.push(k);
    else if (f.readonly || c.denyFields.includes(k)) bad.push(k);
  });
  if (bad.length) throw ai.toolErr('Not allowed to set: ' + bad.join(', '), { denied: true });
  return unknown;
}
const titleOf = (d, o) => String(o[d.titleField] || '').slice(0, 80);
async function collectionTool(tok, act, col, a, ctx) {
  const d = S.collections[col],
    c = tok.permissions.collections[col];
  if (act === 'list' || act === 'get') {
    if (c.read === 'none') throw denied(act, col);
    if (act === 'get') {
      const it = await content.get(col, String(a.id || ''));
      if (c.read === 'published' && !it.published) throw ai.toolErr('Not found');
      return it;
    }
    let items = await content.list(col);
    if (c.read === 'published') items = items.filter((x) => x.published);
    const q = String(a.q || '').toLowerCase();
    if (q) items = items.filter((x) => JSON.stringify(x).toLowerCase().includes(q));
    const off = clamp(a.offset, 0, 1e6, 0),
      lim = clamp(a.limit, 1, 50, 20);
    return { total: items.length, offset: off, items: items.slice(off, off + lim) };
  }
  const mode = c[act];
  if (mode === 'deny' || (act === 'create' && d.noCreate)) throw denied(act, col);
  await ai.checkQuota(tok);
  ctx.write = true;
  ctx.collection = col;
  const notes = [],
    pm = c.publish,
    hasPub = d.fields.some((f) => f.k === 'published');
  if (act === 'delete') {
    const cur = await content.get(col, String(a.id || ''));
    ctx.id = cur.id;
    if (mode === 'approval') {
      const pr = await ai.propose(tok, {
        kind: 'delete',
        collection: col,
        targetId: cur.id,
        summary: 'حذف: ' + titleOf(d, cur),
      });
      await ai.countWrite(tok);
      ctx.status = 'pending';
      return { status: 'pending_approval', proposalId: pr.id };
    }
    await content.remove(col, cur.id);
    await ai.countWrite(tok);
    return { status: 'deleted', id: cur.id };
  }
  const unknown = checkFields(c, d, a);
  if (unknown.length) notes.push('Ignored unknown fields: ' + unknown.join(', '));
  const input = Object.assign({}, a);
  delete input.published;
  delete input.id;
  const pubReq = hasPub && a.published === true,
    unpub = hasPub && a.published === false;
  if (act === 'create') {
    if (mode === 'approval') {
      const payload = clean(d.fields, Object.assign(input, { published: pubReq && pm !== 'deny' }));
      if (pubReq && pm === 'deny')
        notes.push('Saved as draft: publishing is not allowed for this token.');
      const pr = await ai.propose(tok, {
        kind: 'create',
        collection: col,
        payload,
        summary: 'إضافة: ' + titleOf(d, payload),
      });
      await ai.countWrite(tok);
      ctx.status = 'pending';
      return { status: 'pending_approval', proposalId: pr.id, notes };
    }
    let item = await content.create(col, Object.assign(input, { published: false })),
      status = 'created';
    ctx.id = item.id;
    if (pubReq) {
      if (pm === 'allow') {
        item = await content.update(col, item.id, { published: true });
        status = 'created_and_published';
      } else if (pm === 'approval') {
        const pr = await ai.propose(tok, {
          kind: 'update',
          collection: col,
          targetId: item.id,
          payload: { published: true },
          summary: 'نشر: ' + titleOf(d, item),
        });
        notes.push('Saved as draft. Publishing waits for owner approval (proposal ' + pr.id + ').');
      } else notes.push('Saved as draft: publishing is not allowed for this token.');
    }
    await ai.countWrite(tok);
    return { status, item, notes };
  }
  const cur = await content.get(col, String(a.id || ''));
  ctx.id = cur.id;
  const patch = Object.assign({}, input);
  if (unpub) patch.published = false;
  let pubProp = false;
  if (pubReq) {
    if (pm === 'allow' || (mode === 'approval' && pm === 'approval')) patch.published = true;
    else if (pm === 'approval') pubProp = true;
    else notes.push('Publishing ignored: not allowed for this token.');
  }
  if (!Object.keys(patch).length && !pubProp) return { status: 'unchanged', notes };
  if (mode === 'approval') {
    const payload = clean(
      d.fields.filter((f) => !f.readonly),
      patch,
      { partial: true },
    );
    const pr = await ai.propose(tok, {
      kind: 'update',
      collection: col,
      targetId: cur.id,
      payload,
      summary: 'تعديل: ' + titleOf(d, cur),
    });
    await ai.countWrite(tok);
    ctx.status = 'pending';
    return { status: 'pending_approval', proposalId: pr.id, notes };
  }
  let item = cur;
  if (Object.keys(patch).length) item = await content.update(col, cur.id, patch);
  if (pubProp) {
    const pr = await ai.propose(tok, {
      kind: 'update',
      collection: col,
      targetId: cur.id,
      payload: { published: true },
      summary: 'نشر: ' + titleOf(d, cur),
    });
    notes.push('Changes saved. Publishing waits for owner approval (proposal ' + pr.id + ').');
  }
  await ai.countWrite(tok);
  return { status: 'updated', item, notes };
}
async function exec(tok, name, a, ctx) {
  const p = tok.permissions;
  if (name === 'get_schema') return schemaFor(p);
  if (name === 'get_my_permissions')
    return {
      token: tok.name,
      expiresAt: tok.expiresAt || null,
      limits: tok.limits,
      writesToday:
        tok.usage && tok.usage.day === new Date().toISOString().slice(0, 10) ? tok.usage.writes : 0,
      permissions: p,
    };
  if (NAMES[name]) return collectionTool(tok, NAMES[name][0], NAMES[name][1], a, ctx);
  if (name === 'get_settings') {
    const rd = SG.filter((g) => p.settings[g] !== 'none'),
      want = a.group ? [a.group] : rd,
      s = await content.getSettings(),
      o = {};
    want.forEach((g) => {
      if (!rd.includes(g)) throw denied('read', 'settings.' + g);
      o[g] = s[g];
    });
    return o;
  }
  if (name === 'update_settings') {
    const g = a.group,
      mode = p.settings[g];
    if (!SG.includes(g) || (mode !== 'write' && mode !== 'approval'))
      throw denied('update', 'settings.' + g);
    await ai.checkQuota(tok);
    ctx.write = true;
    ctx.collection = 'settings.' + g;
    const values = clean(S.settings[g].fields, a.values || {}, { partial: true });
    if (mode === 'approval') {
      const pr = await ai.propose(tok, {
        kind: 'settings',
        group: g,
        payload: values,
        summary: 'إعدادات: ' + S.settings[g].label,
      });
      await ai.countWrite(tok);
      ctx.status = 'pending';
      return { status: 'pending_approval', proposalId: pr.id };
    }
    await content.saveSettings({ [g]: values });
    await ai.countWrite(tok);
    return { status: 'updated', group: g };
  }
  if (name === 'preview_youtube') {
    if (!p.youtubePreview) throw denied('use', 'preview_youtube');
    return yt.latest(clean(S.settings.youtube.fields, a));
  }
  throw ai.toolErr('Unknown tool: ' + name);
}
async function one(tok, m) {
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string')
    return rpcErr(m && m.id, -32600, 'Invalid Request');
  const id = m.id,
    note = id === undefined || id === null;
  if (m.method === 'initialize') {
    const rv = m.params && m.params.protocolVersion;
    return rpcOk(id, {
      protocolVersion: VERSIONS.includes(rv) ? rv : VERSIONS[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'khawarizm-hub', title: 'Khawarizm Hub', version: '1.0.0' },
      instructions: INSTRUCTIONS,
    });
  }
  if (m.method === 'ping') return rpcOk(id, {});
  if (m.method === 'tools/list') return rpcOk(id, { tools: tools(tok.permissions) });
  if (m.method === 'tools/call') {
    const name = m.params && m.params.name,
      ctx = {};
    if (typeof name !== 'string') return rpcErr(id, -32602, 'Missing tool name');
    if (!tools(tok.permissions).some((t) => t.name === name)) {
      await ai.audit({
        token: tok.name,
        tokenId: tok.id,
        tool: name,
        status: 'denied',
        detail: 'tool not available for this token',
      });
      return rpcOk(id, {
        content: [{ type: 'text', text: 'Tool not available for this token: ' + name }],
        isError: true,
      });
    }
    try {
      const r = await exec(tok, name, (m.params && m.params.arguments) || {}, ctx);
      if (ctx.write)
        await ai.audit({
          token: tok.name,
          tokenId: tok.id,
          tool: name,
          collection: ctx.collection,
          id: ctx.id,
          status: ctx.status || 'ok',
          detail: r && r.status,
        });
      return rpcOk(id, {
        content: [{ type: 'text', text: JSON.stringify(r, null, 1) }],
        isError: false,
      });
    } catch (e) {
      if (!(e.tool || e.status === 422 || e.status === 404)) throw e;
      const msg =
        e.status === 422 ? 'Validation failed: ' + JSON.stringify(e.fields || {}) : e.message;
      await ai.audit({
        token: tok.name,
        tokenId: tok.id,
        tool: name,
        collection: ctx.collection,
        id: ctx.id,
        status: e.denied ? 'denied' : 'error',
        detail: msg.slice(0, 200),
      });
      return rpcOk(id, { content: [{ type: 'text', text: msg }], isError: true });
    }
  }
  if (note) return null;
  return rpcErr(id, -32601, 'Method not found');
}
const http = (res, status, code, message) =>
  send(res, status, rpcErr(null, code, message), { 'Cache-Control': 'no-store' });
async function handle(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(
      res,
      405,
      {
        error: 'method_not_allowed',
        message: 'Stateless MCP endpoint: use POST (Streamable HTTP, JSON responses).',
      },
      { 'Cache-Control': 'no-store' },
    );
  }
  const o = req.headers.origin;
  if (
    o &&
    req.headers.host &&
    new URL(o).host !== req.headers.host &&
    !(process.env.MCP_ALLOWED_ORIGINS || '').split(',').includes(o)
  )
    return http(res, 403, -32000, 'Origin not allowed');
  if (!(await content.getSettings()).ai.enabled)
    return http(res, 503, -32000, 'MCP access is switched off by the site owner');
  let raw = (String(req.headers.authorization || '').match(/^Bearer\s+(\S+)/i) || [])[1];
  if (!raw && process.env.MCP_ALLOW_URL_TOKEN === '1')
    raw = new URL(req.url, 'http://x').searchParams.get('token');
  const tok = await ai.authenticate(raw);
  if (!tok) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="khawarizm-hub"');
    return http(res, 401, -32001, 'Unauthorized');
  }
  if (!(await db.rateLimit('rl:mcp:' + tok.id, tok.limits.perMinute, 60)))
    return http(res, 429, -32000, 'Too many requests');
  const body = await readBody(req),
    msgs = Array.isArray(body) ? body : [body],
    out = [];
  for (const m of msgs) {
    const r = await one(tok, m);
    if (r) out.push(r);
  }
  if (!out.length) {
    res.statusCode = 202;
    return res.end();
  }
  return send(res, 200, Array.isArray(body) ? out : out[0], { 'Cache-Control': 'no-store' });
}
module.exports = { handle, tools };
