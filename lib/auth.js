'use strict';
/* Username + password from env (ADMIN_USERNAME / ADMIN_PASSWORD). Session = HMAC-signed HttpOnly cookie (SESSION_SECRET). No email login. */
const crypto = require('crypto');
const { fail, parseCookies } = require('./http');
const COOKIE = 'hub_admin',
  MAX_AGE = 12 * 3600;
function cfg() {
  const u = process.env.ADMIN_USERNAME,
    p = process.env.ADMIN_PASSWORD,
    s = process.env.SESSION_SECRET;
  if (!u || !p || !s || s.length < 16)
    throw fail(
      503,
      'not_configured',
      'ADMIN_USERNAME, ADMIN_PASSWORD and SESSION_SECRET (16+ chars) must be set in the environment',
    );
  return { u, p, s };
}
const hash = (x) => crypto.createHash('sha256').update(String(x)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
function sign(payload, secret) {
  const b = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return b + '.' + crypto.createHmac('sha256', secret).update(b).digest('base64url');
}
function verify(tok, secret) {
  if (!tok || tok.indexOf('.') < 1) return null;
  const [b, sig] = tok.split('.');
  const exp = crypto.createHmac('sha256', secret).update(b).digest('base64url');
  const x = Buffer.from(sig),
    y = Buffer.from(exp);
  if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return null;
  try {
    const p = JSON.parse(Buffer.from(b, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch (_) {
    return null;
  }
}
function login(user, pass) {
  const c = cfg();
  const ok = same(user, c.u) && same(pass, c.p);
  return ok ? sign({ u: c.u, exp: Date.now() + MAX_AGE * 1000 }, c.s) : null;
}
function session(req) {
  let c;
  try {
    c = cfg();
  } catch (_) {
    return null;
  }
  return verify(parseCookies(req)[COOKIE], c.s);
}
function cookie(req, token, clear) {
  const secure =
    req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL ? '; Secure' : '';
  return (
    COOKIE +
    '=' +
    (clear ? '' : token) +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (clear ? 0 : MAX_AGE) +
    secure
  );
}
function requireAdmin(req) {
  const s = session(req);
  if (!s) throw fail(401, 'unauthorized', 'Login required');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (req.headers['x-hub-admin'] !== '1') throw fail(403, 'csrf', 'Missing admin header');
    const o = req.headers.origin;
    if (o && req.headers.host && new URL(o).host !== req.headers.host)
      throw fail(403, 'csrf', 'Bad origin');
  }
  return s;
}
module.exports = { login, session, cookie, requireAdmin, cfg };
