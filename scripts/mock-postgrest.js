'use strict';
/* Minimal in-memory imitation of the PostgREST endpoints api/_lib/db.js uses (eq/lt filters, order, limit, offset, upsert, delete, 2 RPCs, column validation).
   It lets `npm run test:api` run the real Supabase code path (URLs, headers, encoding, RPC argument names) with no network.
   It encodes OUR assumptions about PostgREST, so it does not replace one smoke test on the real project (see docs/SUPABASE.md). */
const http = require('http');
const COLS = {
  hub_items: ['collection', 'id', 'published', 'sort_order', 'created_at', 'updated_at', 'data'],
  hub_settings: ['key', 'value', 'updated_at'],
  hub_ai_tokens: ['id', 'hash', 'created_at', 'data'],
  hub_ai_proposals: ['id', 'status', 'created_at', 'data'],
  hub_ai_audit: ['id', 't', 'data'],
};
const PK = {
  hub_items: ['collection', 'id'],
  hub_settings: ['key'],
  hub_ai_tokens: ['id'],
  hub_ai_proposals: ['id'],
  hub_ai_audit: ['id'],
};
const RESERVED = ['select', 'order', 'limit', 'offset', 'on_conflict'];
module.exports = function (port, key) {
  const T = {},
    win = new Map();
  Object.keys(COLS).forEach((k) => {
    T[k] = [];
  });
  const clone = (x) => JSON.parse(JSON.stringify(x)),
    lt = (a, b) => (isNaN(a) || isNaN(b) ? String(a) < String(b) : Number(a) < Number(b));
  function filters(u, t) {
    const f = [];
    for (const [k, v] of u.searchParams) {
      if (RESERVED.includes(k)) continue;
      if (!COLS[t].includes(k))
        throw [400, { code: '42703', message: 'column ' + k + ' does not exist' }];
      const m = v.match(/^(eq|lt)\.([\s\S]*)$/);
      if (!m) throw [400, { message: 'bad filter on ' + k }];
      f.push([k, m[1], m[2]]);
    }
    return f;
  }
  const hit = (r, f) => f.every(([k, op, v]) => (op === 'eq' ? String(r[k]) === v : lt(r[k], v)));
  return http
    .createServer((req, res) => {
      let b = '';
      req.on('data', (c) => {
        b += c;
      });
      req.on('end', () => {
        const out = (s, j) => {
          res.statusCode = s;
          res.setHeader('Content-Type', 'application/json');
          res.end(j === undefined ? '' : JSON.stringify(j));
        };
        try {
          if (req.headers.apikey !== key) return out(401, { message: 'Invalid API key' });
          if (req.headers.authorization)
            return out(401, { message: 'a non-JWT secret key must not be sent as Bearer' });
          const u = new URL(req.url, 'http://x'),
            m = u.pathname.match(/^\/rest\/v1\/(.+)$/);
          if (!m) return out(404, { message: 'not found' });
          const name = decodeURIComponent(m[1]),
            prefer = req.headers.prefer || '',
            body = b ? JSON.parse(b) : undefined;
          if (name === 'rpc/hub_rate_limit') {
            const k = body.p_key,
              now = Date.now();
            if (
              typeof k !== 'string' ||
              !Number.isInteger(body.p_max) ||
              !Number.isInteger(body.p_sec)
            )
              return out(404, {
                code: 'PGRST202',
                message: 'no function matches the given name and argument names',
              });
            const w = win.get(k);
            if (!w || w.reset <= now) win.set(k, { hits: 1, reset: now + body.p_sec * 1000 });
            else w.hits++;
            return out(200, win.get(k).hits <= body.p_max);
          }
          if (name === 'rpc/hub_public_bundle') {
            const pub = (c) =>
                T.hub_items.filter((r) => r.collection === c && r.published).map((r) => r.data),
              s = T.hub_settings.find((r) => r.key === 'main');
            return out(200, {
              settings: s ? s.value : {},
              opportunities: pub('opportunities'),
              courses: pub('courses'),
              groups: pub('groups'),
              activities: pub('activities'),
            });
          }
          if (name.startsWith('rpc/'))
            return out(404, { code: 'PGRST202', message: 'unknown function' });
          if (!T[name])
            return out(404, { code: '42P01', message: 'relation ' + name + ' does not exist' });
          const f = filters(u, name);
          if (req.method === 'GET') {
            let a = T[name].filter((r) => hit(r, f)),
              o = u.searchParams.get('order');
            if (o) {
              const [c, d] = o.split('.');
              if (!COLS[name].includes(c)) return out(400, { message: 'bad order column' });
              a = a
                .slice()
                .sort((x, y) => (x[c] > y[c] ? 1 : x[c] < y[c] ? -1 : 0) * (d === 'desc' ? -1 : 1));
            }
            a = a.slice(+u.searchParams.get('offset') || 0);
            const lim = u.searchParams.get('limit');
            if (lim != null) a = a.slice(0, +lim);
            return out(200, clone(a));
          }
          if (req.method === 'POST') {
            const rows = Array.isArray(body) ? body : [body],
              upsert = prefer.includes('resolution=merge-duplicates'),
              conf = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean),
              saved = [];
            for (const r of rows) {
              for (const k of Object.keys(r))
                if (!COLS[name].includes(k))
                  return out(400, {
                    code: 'PGRST204',
                    message: "Could not find the '" + k + "' column of '" + name + "'",
                  });
              if (name === 'hub_ai_audit' && r.id == null)
                r.id = T[name].reduce((mx, x) => Math.max(mx, x.id), 0) + 1;
              const keys = upsert ? (conf.length ? conf : PK[name]) : PK[name],
                i = T[name].findIndex((x) => keys.every((k) => x[k] === r[k]));
              if (i >= 0 && !upsert) return out(409, { code: '23505', message: 'duplicate key' });
              if (i >= 0) {
                Object.assign(T[name][i], clone(r));
                saved.push(T[name][i]);
              } else {
                T[name].push(clone(r));
                saved.push(T[name][T[name].length - 1]);
              }
            }
            return out(201, prefer.includes('return=representation') ? clone(saved) : undefined);
          }
          if (req.method === 'DELETE') {
            if (!f.length) return out(400, { message: 'DELETE requires a WHERE clause' });
            const gone = T[name].filter((r) => hit(r, f));
            T[name] = T[name].filter((r) => !hit(r, f));
            return out(200, prefer.includes('return=representation') ? clone(gone) : undefined);
          }
          out(405, { message: 'method not allowed' });
        } catch (e) {
          if (Array.isArray(e)) return out(e[0], e[1]);
          out(500, { message: String((e && e.message) || e) });
        }
      });
    })
    .listen(port);
};
