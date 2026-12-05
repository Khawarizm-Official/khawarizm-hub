'use strict';
/* Local dev: node dev-server.js  ->  http://localhost:3000  (static files + the same /api handler Vercel runs). Reads .env. */
const http = require('http'), fs = require('fs'), path = require('path');
try { fs.readFileSync('.env', 'utf8').split(/\r?\n/).forEach(l => { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }); } catch (_) { /* no .env */ }
const handler = require('./api/[...slug].js'), PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/api/')) return handler(req, res);
  let f = path.join(process.cwd(), p === '/' ? 'index.html' : p);
  if (!f.startsWith(process.cwd()) || /[\\/]\.(env|data|git)/.test(f) || /[\\/](api|node_modules)[\\/]/.test(f)) { res.statusCode = 404; return res.end('Not found'); }
  if (!path.extname(f) && fs.existsSync(f + '.html')) f += '.html';
  fs.readFile(f, (e, d) => {
    if (e) return fs.readFile(path.join(process.cwd(), '404.html'), (_, d4) => { res.statusCode = 404; res.setHeader('Content-Type', MIME['.html']); res.end(d4 || 'Not found'); });
    res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); res.end(d);
  });
}).listen(PORT, () => console.log('Khawarizm Hub dev server: http://localhost:' + PORT + '  (admin: /admin)'));
