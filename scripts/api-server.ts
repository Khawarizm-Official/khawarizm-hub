/* API-only server used by the integration tests (the real app runs on Next.js). */
import http from 'node:http';
import { handleApi } from '@/server/api/router';

const PORT = process.env.PORT || 3000;

/** Converts a Node request into a Web `Request` the router understands. */
async function toWebRequest(req: http.IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
    else if (value !== undefined) headers.set(name, value);
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && chunks.length > 0;
  return new Request('http://' + req.headers.host + req.url, {
    method: req.method,
    headers,
    body: hasBody ? Buffer.concat(chunks) : undefined,
  });
}

http
  .createServer(async (req, res) => {
    if (!req.url?.startsWith('/api/')) {
      res.statusCode = 200;
      res.end('ok');
      return;
    }
    const response = await handleApi(await toWebRequest(req));
    res.statusCode = response.status;
    response.headers.forEach((value, name) => {
      if (name !== 'set-cookie') res.setHeader(name, value);
    });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.end(Buffer.from(await response.arrayBuffer()));
  })
  .listen(PORT, () => console.log('Khawarizm Hub API test server: http://localhost:' + PORT));
