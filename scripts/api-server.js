'use strict';
/* API-only server used by the integration tests (the real app runs on Next.js). */
const http = require('http');
const handler = require('../lib/api-handler');
const PORT = process.env.PORT || 3000;

http
  .createServer((req, res) => {
    if (req.url.startsWith('/api/')) return handler(req, res);
    res.statusCode = 200;
    res.end('ok');
  })
  .listen(PORT, () => console.log('Khawarizm Hub API test server: http://localhost:' + PORT));
