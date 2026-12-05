'use strict';
const crypto = require('crypto');
/* Tiny HTTP helpers on raw Node req/res so the same handler runs on Vercel and in dev-server.js. */
function send(res, status, body, headers) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (headers) for (const k in headers) res.setHeader(k, headers[k]);
  res.end(JSON.stringify(body));
}
/* JSON + weak ETag; a matching If-None-Match gets 304 with no body. etagSource lets volatile fields (generatedAt) stay out of the ETag. */
function sendCached(req, res, body, headers, etagSource) {
  const tag =
    'W/"' +
    crypto
      .createHash('sha1')
      .update(JSON.stringify(etagSource === undefined ? body : etagSource))
      .digest('base64url')
      .slice(0, 22) +
    '"';
  if (headers) for (const k in headers) res.setHeader(k, headers[k]);
  res.setHeader('ETag', tag);
  if (
    String(req.headers['if-none-match'] || '')
      .split(',')
      .map((x) => x.trim())
      .includes(tag)
  ) {
    res.statusCode = 304;
    return res.end();
  }
  send(res, 200, body);
}
function fail(status, code, message, extra) {
  const e = new Error(message || code);
  e.status = status;
  e.code = code;
  if (extra) Object.assign(e, extra);
  return e;
}
async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    try {
      return JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body);
    } catch (_) {
      throw fail(400, 'bad_json', 'Invalid JSON');
    }
  }
  return new Promise((resolve, reject) => {
    let n = 0;
    const ch = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > 200000) {
        reject(fail(413, 'too_large', 'Body too large'));
        req.destroy();
        return;
      }
      ch.push(c);
    });
    req.on('end', () => {
      if (!ch.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(ch).toString('utf8')));
      } catch (_) {
        reject(fail(400, 'bad_json', 'Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}
function ip(req) {
  return (
    String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '')
      .split(',')[0]
      .trim() || 'unknown'
  );
}
function parseCookies(req) {
  const o = {};
  String(req.headers.cookie || '')
    .split(';')
    .forEach((p) => {
      const i = p.indexOf('=');
      if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
    });
  return o;
}
module.exports = { send, sendCached, fail, readBody, ip, parseCookies };
