'use strict';
/* One serverless function = whole API (keeps us under any function-count limit). Routes:
   PUBLIC  GET /api/public            published content + public settings (CDN-cached, purged on every write, ETag, last-good fallback)
           GET /api/youtube/latest    video for the home page (latest or pinned)
           POST /api/suggestions      improvement-suggestion form
           GET /api/health            database round trip (also the daily cron that keeps a free Supabase project from being paused)
   MCP     POST /api/mcp              AI access (Model Context Protocol), see docs/MCP.md
   AUTH    POST /api/auth/login | POST /api/auth/logout | GET /api/auth/session
   ADMIN   GET /api/admin/overview
           GET|POST /api/admin/:collection        PUT|DELETE /api/admin/:collection/:id
           GET|PUT /api/admin/settings            POST /api/admin/youtube/preview
           GET|POST /api/admin/ai/tokens          PUT|DELETE /api/admin/ai/tokens/:id
           GET /api/admin/ai/proposals            POST /api/admin/ai/proposals/:id/approve|reject
           GET /api/admin/ai/audit                                                       */
const S = require('./schema');
const { send, sendCached, fail, readBody, ip } = require('./http');
const db = require('./db'),
  cache = require('./cache'),
  auth = require('./auth'),
  yt = require('./youtube'),
  content = require('./content'),
  ai = require('./ai'),
  mcp = require('./mcp');
const { clean } = require('./validate');
const COLS = content.COLS,
  NOSTORE = { 'Cache-Control': 'no-store' };
const now = content.now,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  byDate = content.byDate,
  byOrder = content.byOrder;
const effective = (o) =>
  o.status === 'open' && o.deadline && o.deadline < now().slice(0, 10)
    ? Object.assign({}, o, { status: 'ended' })
    : o;
let lastGood =
  null; /* last bundle that was built successfully (per warm instance): served if the database is down or paused */
async function publicBundle() {
  const raw = await db.publicBundle(),
    settings = content.withDefaults(raw.settings || {});
  const pub = (a) => (a || []).filter((x) => x.published),
    links = {};
  Object.keys(settings.links).forEach((k) => {
    if (settings.links[k]) links[k] = settings.links[k];
  });
  const a = settings.announcement;
  return {
    settings: { links, announcement: a.enabled && a.text ? a : null },
    opportunities: pub(raw.opportunities).map(effective).sort(byDate),
    courses: pub(raw.courses).sort(byOrder),
    groups: pub(raw.groups).sort(byOrder),
    activities: pub(raw.activities).sort(byDate),
  };
}
async function servePublic(req, res) {
  let body,
    stale = false;
  try {
    body = await publicBundle();
    lastGood = body;
  } catch (e) {
    if (!lastGood) throw e;
    console.error('public bundle failed, serving the last good copy:', e.message);
    body = lastGood;
    stale = true;
  }
  return sendCached(
    req,
    res,
    Object.assign({ generatedAt: now() }, body),
    stale ? cache.publicStale() : cache.publicData(),
    body,
  );
}
function origin(req) {
  return (
    (req.headers['x-forwarded-proto'] || (process.env.VERCEL ? 'https' : 'http')) +
    '://' +
    req.headers.host
  );
}
async function adminAI(req, res, parts) {
  const m = req.method,
    r = parts[2],
    id = parts[3],
    act = parts[4];
  if (r === 'tokens') {
    if (!id && m === 'GET')
      return send(
        res,
        200,
        {
          items: await ai.listTokens(),
          mcpUrl: origin(req) + '/api/mcp',
          enabled: (await content.getSettings()).ai.enabled,
        },
        NOSTORE,
      );
    if (!id && m === 'POST')
      return send(res, 201, await ai.createToken(await readBody(req)), NOSTORE);
    if (id && m === 'PUT')
      return send(res, 200, await ai.updateToken(id, await readBody(req)), NOSTORE);
    if (id && m === 'DELETE') return send(res, 200, await ai.removeToken(id), NOSTORE);
  }
  if (r === 'proposals') {
    if (!id && m === 'GET') return send(res, 200, await ai.proposals(), NOSTORE);
    if (id && m === 'POST' && (act === 'approve' || act === 'reject'))
      return send(res, 200, await ai.decide(id, act === 'approve'), NOSTORE);
  }
  if (r === 'audit' && m === 'GET') return send(res, 200, await ai.auditLog(), NOSTORE);
  throw fail(404, 'not_found', 'Not found');
}
async function admin(req, res, parts) {
  auth.requireAdmin(req);
  const m = req.method,
    b = parts[1],
    c = parts[2];
  if (b === 'ai') return adminAI(req, res, parts);
  if (b === 'overview' && m === 'GET') {
    const out = {
      storage: db.mode,
      youtubeChannelInEnv: !!process.env.YOUTUBE_CHANNEL_ID,
      collections: {},
    };
    for (const k of COLS) {
      const a = await db.list(k);
      out.collections[k] = {
        total: a.length,
        published: a.filter((x) => x.published).length,
        fresh: a.filter((x) => x.status === 'new').length,
      };
    }
    out.ai = {
      enabled: (await content.getSettings()).ai.enabled,
      tokens: (await db.tokens.list()).length,
      pending: await db.proposals.pending(),
    };
    return send(res, 200, out, NOSTORE);
  }
  if (b === 'settings') {
    if (m === 'GET') return send(res, 200, await content.getSettings(), NOSTORE);
    if (m === 'PUT')
      return send(res, 200, await content.saveSettings(await readBody(req)), NOSTORE);
  }
  if (b === 'youtube' && c === 'preview' && m === 'POST')
    return send(
      res,
      200,
      await yt.latest(clean(S.settings.youtube.fields, await readBody(req))),
      NOSTORE,
    );
  content.def(b);
  if (!c && m === 'GET') return send(res, 200, await content.list(b), NOSTORE);
  if (!c && m === 'POST')
    return send(res, 201, await content.create(b, await readBody(req)), NOSTORE);
  if (c && m === 'PUT')
    return send(res, 200, await content.update(b, c, await readBody(req)), NOSTORE);
  if (c && m === 'DELETE') return send(res, 200, await content.remove(b, c), NOSTORE);
  throw fail(405, 'method_not_allowed', 'Method not allowed');
}
module.exports = async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost'),
      parts = url.pathname
        .replace(/^\/api\/?/, '')
        .split('/')
        .filter(Boolean)
        .map(decodeURIComponent),
      m = req.method,
      a = parts[0],
      b = parts[1];
    if (a === 'mcp') return await mcp.handle(req, res);
    if (m === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }
    if (a === 'auth') {
      if (b === 'session' && m === 'GET') {
        let configured = true;
        try {
          auth.cfg();
        } catch (_) {
          configured = false;
        }
        return send(res, 200, { authenticated: !!auth.session(req), configured }, NOSTORE);
      }
      if (b === 'logout' && m === 'POST') {
        res.setHeader('Set-Cookie', auth.cookie(req, '', true));
        return send(res, 200, { ok: true }, NOSTORE);
      }
      if (b === 'login' && m === 'POST') {
        auth.cfg();
        if (!(await db.rateLimit('rl:login:' + ip(req), 8, 900)))
          throw fail(429, 'too_many', 'محاولات كتير. جرّب بعد شوية.');
        const body = await readBody(req),
          tok = auth.login(String(body.username || ''), String(body.password || ''));
        if (!tok) {
          await sleep(600);
          throw fail(401, 'invalid_credentials', 'اليوزرنيم أو الباسورد غلط');
        }
        res.setHeader('Set-Cookie', auth.cookie(req, tok));
        return send(res, 200, { ok: true }, NOSTORE);
      }
    }
    if (a === 'public' && m === 'GET') return await servePublic(req, res);
    if (a === 'youtube' && b === 'latest' && m === 'GET')
      return sendCached(
        req,
        res,
        await yt.latestCached((await content.getSettings()).youtube),
        cache.video(),
      );
    if (a === 'health' && m === 'GET') {
      try {
        await db.ping();
        return send(
          res,
          200,
          { ok: true, storage: db.mode },
          { 'Cache-Control': 'public, max-age=0, s-maxage=60' },
        );
      } catch (e) {
        console.error('health check failed:', e.message);
        return send(res, 503, { ok: false, storage: db.mode }, NOSTORE);
      }
    }
    if (a === 'suggestions' && m === 'POST') {
      if (!(await db.rateLimit('rl:sug:' + ip(req), 5, 3600)))
        throw fail(429, 'too_many', 'اتبعت اقتراحات كتير. جرّب بعد شوية.');
      const body = await readBody(req);
      if (body.website) return send(res, 200, { ok: true }, NOSTORE); /* honeypot */
      const v = clean(
        S.collections.suggestions.fields
          .map((f) => Object.assign({}, f, { readonly: false }))
          .filter((f) => f.k !== 'status'),
        body,
      );
      if (v.text.length < 5)
        throw fail(422, 'validation', 'الاقتراح قصير', {
          fields: { text: 'اكتب كام كلمة على الأقل' },
        });
      await db.put(
        'suggestions',
        Object.assign(
          { id: content.rid('sug'), status: 'new', createdAt: now(), updatedAt: now() },
          v,
        ),
      );
      if (Math.random() < 0.05) db.trim('suggestions', 1000).catch(() => {}); /* spam cap */
      return send(res, 201, { ok: true }, NOSTORE);
    }
    if (a === 'admin') return await admin(req, res, parts);
    throw fail(404, 'not_found', 'Not found');
  } catch (e) {
    const st = e.status || 500;
    if (st >= 500) console.error(e);
    send(
      res,
      st,
      {
        error: e.code || 'server_error',
        message: st < 500 || e.code === 'not_configured' ? e.message : 'Server error',
        fields: e.fields,
      },
      NOSTORE,
    );
  }
};
